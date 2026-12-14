import { test, expect } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { mockSupabase, seedSupabaseSession } from "./helpers/mock-supabase.js";

const OWNER_ID = "00000000-0000-4000-8000-000000000901";
const GROUPS = ["A","B","C","D","E","F","G","H","I","J","K","L","M","N","Ñ","O","P","Q","R","S","T","U","V","W","X","Y"];
const idFor = index => "00000000-0000-4000-8000-" + String(100000000000 + index).slice(-12);

async function expectParticipantCount(page, expected) {
  const heading = page.getByRole("heading", {
    level: 2,
    name: /^Participantes registrados/u,
  });
  await expect(heading).toBeVisible();
  const accessibleText = (await heading.innerText()).replace(/\s+/gu, " ").trim();
  const match = accessibleText.match(/^Participantes registrados\s+([\d.,\u00a0\u202f]+)$/u);
  expect(match, "Unexpected participant-count heading: \"" + accessibleText + "\"").not.toBeNull();
  const displayedCount = Number(match[1].replace(/[.,\s\u00a0\u202f]/gu, ""));
  expect(Number.isSafeInteger(displayedCount), "Displayed participant count must parse as a safe integer").toBe(true);
  expect(displayedCount, "Displayed participant count must equal the exact expected total").toBe(expected);
}

function syntheticParticipants(count = 1284) {
  return Array.from({ length: count }, (_, index) => {
    const group = index === count - 1 ? "Ñ" : GROUPS[index % GROUPS.length];
    const active = index % 7 !== 0;
    const lastName = index === count - 1 ? "García" : "Apellido" + String(index).padStart(3, "0");
    const firstName = index === count - 1 ? "María" : index === 0 ? "María Fernanda de los Ángeles del Carmen" : "Estudiante" + String(count - index).padStart(3, "0");
    return {
      id: idFor(index + 1),
      email: index === count - 1 ? "maria.garcia@example.test" : "estudiante" + String(index).padStart(3, "0") + "@example.test",
      first_name: firstName,
      second_name: index === count - 1 ? "Elena" : index === 0 ? "Alejandra" : "Prueba",
      last_name: index === 0 ? "Rodríguez Hernández de la Cruz" : lastName,
      second_last_name: index === 0 ? "González de los Santos" : "Fixture",
      academic_year: "12°",
      group_name: group,
      user_id: null,
      is_active: active,
      created_at: new Date(Date.UTC(2026, 0, 1 + (index % 28), 10, index % 60)).toISOString(),
    };
  });
}

test("Owner gestiona 1284 participantes con paginación real de RPC, filtros combinados y exportación completa", async ({ page }, testInfo) => {
  const participants = syntheticParticipants(1284);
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
  await expectParticipantCount(page, participants.length);
  const tableRows = page.locator(".pps-participants-table tbody tr");
  await expect(tableRows).toHaveCount(50);
  await expect(page.getByText("Página 1 de 26")).toBeVisible();
  await expect(tableRows.first().locator(".pps-group-chip")).toHaveText("A");
  await expect(tableRows.nth(19).locator(".pps-group-chip")).toHaveText("A");
  await expect(tableRows.nth(49).locator(".pps-group-chip")).toHaveText("A");
  await expect(tableRows.first().locator(".pps-person-cell strong")).toHaveText("Estudiante010 Prueba Apellido1274 Fixture");
  await page.screenshot({ path: testInfo.outputPath("participants-1284-desktop-1440.png"), fullPage: true, animations: "disabled" });

  const groupHeader = page.locator(".pps-participants-table thead th").nth(2);
  await expect(groupHeader).toHaveAttribute("aria-sort", "ascending");
  await page.locator(".pps-participants-table thead").getByRole("button", { name: "Participante", exact: true }).click();
  await expect(page.locator(".pps-participants-table thead th").first()).toHaveAttribute("aria-sort", "ascending");
  await page.getByLabel("Filas por página").selectOption("100");
  await expect(tableRows).toHaveCount(100);
  await page.getByLabel("Filas por página").selectOption("50");
  await expect(tableRows).toHaveCount(50);

  const lastNameOnPageOne = await tableRows.last().locator(".pps-person-cell strong").innerText();
  await page.getByRole("button", { name: "Siguiente" }).click();
  await expect(page.getByText("Página 2 de 26")).toBeVisible();
  await expect(tableRows).toHaveCount(50);
  const firstNameOnPageTwo = await tableRows.first().locator(".pps-person-cell strong").innerText();
  expect(
    firstNameOnPageTwo.localeCompare(lastNameOnPageOne, "es"),
    "Ascending participant-name order must continue across the page boundary"
  ).toBeGreaterThanOrEqual(0);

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
  await expectParticipantCount(page, participants.length);

  const downloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: "Exportar CSV para Excel" }).click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toBe("pps-participantes.csv");
  const downloadedPath = await download.path();
  expect(downloadedPath).toBeTruthy();
  const csv = await readFile(downloadedPath, "utf8");
  expect(csv.split(/\r?\n/).filter(Boolean)).toHaveLength(1285);

  const exportCalls = mock.rpcCalls.filter(call => call.name === "admin_list_participants" && call.body.p_search == null);
  expect(exportCalls.some(call => call.body.p_page_size === 100)).toBe(true);
  expect(new Set(exportCalls.map(call => call.body.p_page)).size).toBeGreaterThanOrEqual(13);
  expect(mock.requests.every(request => request.intercepted)).toBe(true);
  expect(pageErrors).toEqual([]);

  const stressViewports=[
    {id:"mobile-narrow-320",width:320,height:640},
    {id:"mobile-390",width:390,height:844},
    {id:"tablet-portrait-768",width:768,height:1024},
    {id:"tablet-landscape-1024",width:1024,height:768},
    {id:"desktop-1440",width:1440,height:900},
    {id:"desktop-wide-1920",width:1920,height:1080},
  ];
  for(const viewport of stressViewports){
    await page.setViewportSize({width:viewport.width,height:viewport.height});
    await expect(page.locator(".pps-admin-shell")).toBeVisible();
    await expect(page.getByLabel("Buscar participantes")).toBeVisible();
    await expect(page.getByLabel("Ordenar participantes")).toBeVisible();
    await expect(page.getByRole("button", { name: "Cambiar a orden descendente" })).toBeVisible();
    await expect(tableRows.first()).toBeVisible();
    const geometry=await page.evaluate(()=>({viewport:document.documentElement.clientWidth,document:document.documentElement.scrollWidth}));
    expect(geometry.document,"document must not overflow at "+viewport.id).toBeLessThanOrEqual(geometry.viewport+1);
    await page.screenshot({path:testInfo.outputPath("participants-1284-"+viewport.id+".png"),fullPage:true,animations:"disabled"});
  }
});
