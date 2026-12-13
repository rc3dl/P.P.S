import { test, expect } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { mockSupabase, seedSupabaseSession } from "./helpers/mock-supabase.js";

const OWNER_ID = "00000000-0000-4000-8000-000000000901";
const GROUPS = ["A","B","C","D","E","F","G","H","I","J","K","L","M","N","Ñ","O","P","Q","R","S","T","U","V","W","X","Y"];
const idFor = index => "00000000-0000-4000-8000-" + String(100000000000 + index).slice(-12);

function syntheticParticipants(count = 520) {
  return Array.from({ length: count }, (_, index) => {
    const group = index === count - 1 ? "Ñ" : GROUPS[index % GROUPS.length];
    const active = index % 7 !== 0;
    const lastName = index === count - 1 ? "García" : "Apellido" + String(index).padStart(3, "0");
    const firstName = index === count - 1 ? "María" : "Estudiante" + String(count - index).padStart(3, "0");
    return {
      id: idFor(index + 1),
      email: index === count - 1 ? "maria.garcia@example.test" : "estudiante" + String(index).padStart(3, "0") + "@example.test",
      first_name: firstName,
      second_name: index === count - 1 ? "Elena" : "Prueba",
      last_name: lastName,
      second_last_name: "Fixture",
      academic_year: "12°",
      group_name: group,
      user_id: null,
      is_active: active,
      created_at: new Date(Date.UTC(2026, 0, 1 + (index % 28), 10, index % 60)).toISOString(),
    };
  });
}

test("Owner gestiona 520 participantes con paginación real de RPC, filtros combinados y exportación completa", async ({ page }, testInfo) => {
  const participants = syntheticParticipants(520);
  const mock = await mockSupabase(page, {
    role: "owner",
    userId: OWNER_ID,
    fixtures: {
      participants,
      proposals: [],
      options: [],
      votes: [],
      tallies: [],
      invites: [],
      roles: [{ user_id: OWNER_ID, role: "owner", assigned_by: OWNER_ID, created_at: "2026-01-01T00:00:00Z" }],
      audit: [],
    },
  });
  await seedSupabaseSession(page, { userId: OWNER_ID, email: "owner@example.test" });
  const pageErrors = [];
  page.on("pageerror", error => pageErrors.push(error.message));

  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto("#admin", { waitUntil: "domcontentloaded" });
  await expect(page.getByRole("heading", { name: "Resumen general", level: 1 })).toBeVisible({ timeout: 15000 });

  const nav = page.getByRole("navigation", { name: "Navegación administrativa" });
  await nav.getByRole("button", { name: "Participantes" }).click();
  await expect(page.getByRole("heading", { name: "Participantes", level: 1 })).toBeVisible();
  await expect(page.getByRole("heading", { name: /Participantes registrados.*520/ })).toBeVisible({ timeout: 10000 });
  const tableRows = page.locator(".pps-participants-table tbody tr");
  await expect(tableRows).toHaveCount(50);
  await expect(page.getByText("Página 1 de 11")).toBeVisible();
  await expect(tableRows.first().locator(".pps-group-chip")).toHaveText("A");
  await expect(tableRows.nth(19).locator(".pps-group-chip")).toHaveText("A");
  await expect(tableRows.nth(20).locator(".pps-group-chip")).toHaveText("B");
  await expect(tableRows.first().locator(".pps-person-cell strong")).toHaveText("Estudiante026 Prueba Apellido494 Fixture");
  await page.screenshot({ path: testInfo.outputPath("participants-520-desktop-1440.png"), fullPage: true, animations: "disabled" });

  const groupHeader = page.locator(".pps-participants-table thead th").nth(2);
  await expect(groupHeader).toHaveAttribute("aria-sort", "ascending");
  await page.locator(".pps-participants-table thead").getByRole("button", { name: "Participante", exact: true }).click();
  await expect(page.locator(".pps-participants-table thead th").first()).toHaveAttribute("aria-sort", "ascending");
  await page.getByLabel("Filas por página").selectOption("100");
  await expect(tableRows).toHaveCount(100);
  await page.getByLabel("Filas por página").selectOption("50");
  await expect(tableRows).toHaveCount(50);

  await page.getByRole("button", { name: "Siguiente" }).click();
  await expect(page.getByText("Página 2 de 11")).toBeVisible();
  await expect(tableRows).toHaveCount(50);

  await page.getByLabel("Buscar participantes").fill("Garcia");
  await expect(tableRows).toHaveCount(1);
  await expect(page.getByText("María Elena García Fixture")).toBeVisible();

  await page.getByLabel("Filtrar participantes por grado").selectOption("12°");
  await page.getByLabel("Filtrar participantes por grupo").selectOption("Ñ");
  await page.getByLabel("Filtrar participantes por estado").selectOption("active");
  await expect(tableRows).toHaveCount(1);
  await expect(page.getByText("maria.garcia@example.test")).toBeVisible();
  await expect(tableRows.first().locator(".pps-group-chip")).toHaveText("Ñ");

  await page.getByLabel("Buscar participantes").fill("");
  await page.getByLabel("Filtrar participantes por grupo").selectOption("all");
  await page.getByLabel("Filtrar participantes por estado").selectOption("all");
  await expect(page.getByRole("heading", { name: /Participantes registrados.*520/ })).toBeVisible();

  const downloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: "Exportar CSV para Excel" }).click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toBe("pps-participantes.csv");
  const downloadedPath = await download.path();
  expect(downloadedPath).toBeTruthy();
  const csv = await readFile(downloadedPath, "utf8");
  expect(csv.split(/\r?\n/).filter(Boolean)).toHaveLength(521);

  const exportCalls = mock.rpcCalls.filter(call => call.name === "admin_list_participants" && call.body.p_search == null);
  expect(exportCalls.some(call => call.body.p_page_size === 100)).toBe(true);
  expect(new Set(exportCalls.map(call => call.body.p_page)).size).toBeGreaterThanOrEqual(6);
  expect(mock.requests.every(request => request.intercepted)).toBe(true);
  expect(pageErrors).toEqual([]);

  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.locator(".pps-admin-shell")).toBeVisible();
  await expect(page.getByLabel("Buscar participantes")).toBeVisible();
  await expect(page.getByLabel("Ordenar participantes")).toBeVisible();
  await expect(page.getByRole("button", { name: "Cambiar a orden descendente" })).toBeVisible();
  await expect(tableRows.first()).toBeVisible();
  const horizontalOverflow = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth);
  expect(horizontalOverflow).toBe(false);
  await page.screenshot({ path: testInfo.outputPath("participants-520-mobile-390.png"), fullPage: true, animations: "disabled" });
});
