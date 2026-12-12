import { test, expect } from "@playwright/test";
import { mockSupabase, seedSupabaseSession } from "./helpers/mock-supabase.js";

const ids = {
  admin: "00000000-0000-4000-8000-000000000901",
  student: "00000000-0000-4000-8000-000000000902",
  owner: "00000000-0000-4000-8000-000000000903",
  participant: "00000000-0000-4000-8000-000000000904",
  proposal: "00000000-0000-4000-8000-000000000905",
  option: "00000000-0000-4000-8000-000000000906",
};

function roleRows(role, userId) {
  return [{ user_id: userId, role, assigned_by: ids.owner, created_at: "2026-01-01T00:00:00Z" }];
}

test("student can update only their five school profile fields without ending the session", async ({ page }) => {
  const participant = {
    id: ids.participant,
    user_id: ids.student,
    first_name: "Ana",
    second_name: "María",
    last_name: "Prueba",
    second_last_name: "Sintética",
    group_name: "A",
    is_active: true,
    email: "student@example.test",
  };
  await mockSupabase(page, {
    role: "student",
    userId: ids.student,
    fixtures: { participants: [participant], roles: roleRows("student", ids.student) },
  });

  const updates = [];
  await page.route("**/rest/v1/participants**", async (route) => {
    const request = route.request();
    if (request.method() !== "PATCH") return route.fallback();

    const url = new URL(request.url());
    const patch = request.postDataJSON();
    updates.push({ url: request.url(), patch });
    Object.assign(participant, patch);
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify(participant),
    });
  });

  await seedSupabaseSession(page, { userId: ids.student, email: "student@example.test" });
  await page.goto("/", { waitUntil: "domcontentloaded" });

  await expect(page.getByRole("button", { name: "Mi perfil" })).toBeVisible({ timeout: 15000 });
  await page.getByRole("button", { name: "Mi perfil" }).click();

  await page.getByLabel("Primer nombre").fill("Ana Lucía");
  await page.getByLabel("Segundo nombre").fill("María Elena");
  await page.getByLabel("Primer apellido").fill("Prueba Actualizada");
  await page.getByLabel("Segundo apellido").fill("Perfil");
  await page.getByLabel("Grupo").selectOption("Ñ");
  await page.getByRole("button", { name: "Guardar cambios" }).click();

  await expect(page.getByRole("status").filter({ hasText: "Tu perfil se actualizó correctamente." })).toBeVisible();
  expect(updates).toHaveLength(1);
  expect(new URL(updates[0].url).searchParams.get("id")).toBe("eq." + ids.participant);
  expect(new URL(updates[0].url).searchParams.get("user_id")).toBe("eq." + ids.student);
  expect(Object.keys(updates[0].patch).sort()).toEqual([
    "first_name", "group_name", "last_name", "second_last_name", "second_name",
  ].sort());
  expect(updates[0].patch.group_name).toBe("Ñ");
  expect(updates[0].patch.email).toBeUndefined();
  expect(updates[0].patch.user_id).toBeUndefined();
  expect(updates[0].patch.is_active).toBeUndefined();

  await page.getByRole("button", { name: "Volver al inicio" }).click();
  await expect(page.getByRole("heading", { name: /Hola, Ana Lucía/ })).toBeVisible();
  await expect(page.locator(".canyon-card-description").filter({ hasText: "Grupo Ñ" })).toBeVisible();
});

test("Admin can change only a participant group from the roster", async ({ page }) => {
  const participant = {
    id: ids.participant,
    user_id: "00000000-0000-4000-8000-000000000910",
    first_name: "Estudiante",
    second_name: "De",
    last_name: "Prueba",
    second_last_name: "Sintética",
    email: "participant@example.test",
    group_name: "A",
    is_active: true,
    created_at: "2026-01-01T00:00:00Z",
  };
  await mockSupabase(page, {
    role: "admin",
    userId: ids.admin,
    fixtures: { participants: [participant], roles: roleRows("admin", ids.admin) },
  });

  const patches = [];
  await page.route("**/rest/v1/participants**", async (route) => {
    const request = route.request();
    if (request.method() !== "PATCH") return route.fallback();

    const url = new URL(request.url());
    const patch = request.postDataJSON();
    patches.push({ url: request.url(), patch });
    Object.assign(participant, patch);
    await route.fulfill({ status: 204, body: "" });
  });

  await seedSupabaseSession(page, { userId: ids.admin, email: "admin@example.test" });
  await page.goto("#admin", { waitUntil: "domcontentloaded" });

  await expect(page.getByRole("heading", { name: "Resumen general" })).toBeVisible({ timeout: 15000 });
  const nav = page.getByRole("navigation", { name: "Navegación administrativa" });
  await expect(nav.getByRole("button", { name: "Votaciones y resultados" })).toHaveCount(0);
  await expect(nav.getByRole("button", { name: "Administradores" })).toHaveCount(0);
  await nav.getByRole("button", { name: "Participantes" }).click();

  await expect(page.getByText("participant@example.test")).toBeVisible();
  await page.getByRole("button", { name: /Cambiar grupo de Estudiante De Prueba Sintética/ }).click();

  const dialog = page.getByRole("dialog", { name: "Actualizar grupo" });
  await expect(dialog).toBeVisible();
  await dialog.getByLabel("Grupo del estudiante").selectOption("Ñ");
  await dialog.getByRole("button", { name: "Guardar grupo" }).click();

  await expect(page.getByRole("status").filter({ hasText: "Grupo del estudiante actualizado." })).toBeVisible();
  expect(patches).toHaveLength(1);
  expect(new URL(patches[0].url).searchParams.get("id")).toBe("eq." + ids.participant);
  expect(patches[0].patch).toEqual({ group_name: "Ñ" });
  await expect(page.locator(".pps-group-chip").filter({ hasText: "Ñ" })).toBeVisible();
});

test("Admin creates a proposal and submits it to Owner review; it is not visible in public voting", async ({ page }) => {
  const proposals = [];
  const options = [];
  await mockSupabase(page, {
    role: "admin",
    userId: ids.admin,
    fixtures: { participants: [], proposals, options, roles: roleRows("admin", ids.admin) },
  });

  const rpcCalls = [];
  await page.route("**/rest/v1/rpc/create_proposal_with_option", async (route) => {
    const body = route.request().postDataJSON();
    rpcCalls.push(body);
    const proposal = {
      id: ids.proposal,
      title: body.p_title,
      description: body.p_description,
      category: body.p_category,
      image_url: body.p_image_url,
      image_path: body.p_image_path,
      status: body.p_submit_for_review ? "pending_review" : "draft",
      starts_at: body.p_starts_at,
      ends_at: body.p_ends_at,
      results_published: false,
      created_by: ids.admin,
      created_at: "2026-01-02T00:00:00Z",
      updated_at: "2026-01-02T00:00:00Z",
    };
    proposals.push(proposal);
    options.push({
      id: ids.option,
      proposal_id: ids.proposal,
      label: "Voto por esta propuesta",
      description: "",
      sort_order: 0,
      created_by: ids.admin,
    });
    await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(proposal) });
  });

  await seedSupabaseSession(page, { userId: ids.admin, email: "admin@example.test" });
  await page.goto("#admin", { waitUntil: "domcontentloaded" });
  await expect(page.getByRole("heading", { name: "Resumen general" })).toBeVisible({ timeout: 15000 });

  const nav = page.getByRole("navigation", { name: "Navegación administrativa" });
  await nav.getByRole("button", { name: "Propuestas" }).click();
  await page.getByLabel("Nombre de la prenda").fill("Fixture · Borrador para revisión");
  await page.getByLabel("Detalles del diseño").fill("Propuesta sintética para comprobar el flujo.");
  await page.getByRole("button", { name: "Enviar a revisión" }).click();

  await expect(page.getByText("Propuesta enviada al Owner.", { exact: false })).toBeVisible();
  expect(rpcCalls).toHaveLength(1);
  expect(rpcCalls[0].p_submit_for_review).toBe(true);
  expect(rpcCalls[0].p_title).toBe("Fixture · Borrador para revisión");
  await expect(page.getByRole("article").getByText("Pendiente de revisión")).toBeVisible();

  await page.goto("#votaciones", { waitUntil: "domcontentloaded" });
  await expect(page.getByText("Fixture · Borrador para revisión")).toHaveCount(0);
});

test("Owner can approve a pending proposal and open voting", async ({ page }) => {
  const pending = {
    id: ids.proposal,
    title: "Fixture · Propuesta pendiente",
    description: "Propuesta sintética.",
    category: "prenda",
    image_url: null,
    image_path: null,
    status: "pending_review",
    starts_at: null,
    ends_at: null,
    results_published: false,
    created_by: ids.admin,
    created_at: "2026-01-02T00:00:00Z",
    updated_at: "2026-01-02T00:00:00Z",
  };
  const proposals = [pending];
  const options = [{
    id: ids.option,
    proposal_id: ids.proposal,
    label: "Voto por esta propuesta",
    description: "",
    sort_order: 0,
    created_by: ids.admin,
  }];
  await mockSupabase(page, {
    role: "owner",
    userId: ids.owner,
    fixtures: { participants: [], proposals, options, roles: roleRows("owner", ids.owner) },
  });

  const decisions = [];
  await page.route("**/rest/v1/rpc/review_proposal", async (route) => {
    const body = route.request().postDataJSON();
    decisions.push(body);
    pending.status = body.p_decision;
    await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(pending) });
  });

  page.on("dialog", (dialog) => dialog.accept());
  await seedSupabaseSession(page, { userId: ids.owner, email: "owner@example.test" });
  await page.goto("#admin", { waitUntil: "domcontentloaded" });
  await expect(page.getByRole("heading", { name: "Resumen general" })).toBeVisible({ timeout: 15000 });

  const nav = page.getByRole("navigation", { name: "Navegación administrativa" });
  await nav.getByRole("button", { name: "Propuestas" }).click();
  await expect(page.getByRole("article").getByText("Pendiente de revisión")).toBeVisible();
  await page.getByRole("button", { name: "Aprobar y abrir" }).click();

  await expect(page.getByText("Propuesta aprobada y votación abierta.")).toBeVisible();
  expect(decisions).toEqual([{ p_proposal_id: ids.proposal, p_decision: "open" }]);
  await expect(page.getByRole("article").getByText("Abierta", { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Cerrar votación" })).toBeVisible();
});


test("Owner can return a proposal to draft or reject it during review", async ({ page }) => {
  const returnId = "00000000-0000-4000-8000-000000000921";
  const rejectId = "00000000-0000-4000-8000-000000000922";
  const proposals = [
    {
      id: returnId,
      title: "Fixture · Devolver a borrador",
      description: "Propuesta sintética.",
      category: "prenda",
      image_url: null,
      image_path: null,
      status: "pending_review",
      starts_at: null,
      ends_at: null,
      results_published: false,
      created_by: ids.admin,
      created_at: "2026-01-02T00:00:00Z",
      updated_at: "2026-01-02T00:00:00Z",
    },
    {
      id: rejectId,
      title: "Fixture · Rechazar propuesta",
      description: "Propuesta sintética.",
      category: "nombre",
      image_url: null,
      image_path: null,
      status: "pending_review",
      starts_at: null,
      ends_at: null,
      results_published: false,
      created_by: ids.admin,
      created_at: "2026-01-03T00:00:00Z",
      updated_at: "2026-01-03T00:00:00Z",
    },
  ];
  const options = proposals.map((proposal, index) => ({
    id: "00000000-0000-4000-8000-00000000092" + (index + 3),
    proposal_id: proposal.id,
    label: "Voto por esta propuesta",
    description: "",
    sort_order: 0,
    created_by: ids.admin,
  }));
  await mockSupabase(page, {
    role: "owner",
    userId: ids.owner,
    fixtures: {
      participants: [],
      proposals,
      options,
      votes: [],
      tallies: [],
      roles: roleRows("owner", ids.owner),
      invites: [],
      audit: [],
    },
  });

  const decisions = [];
  await page.route("**/rest/v1/rpc/review_proposal", async (route) => {
    const body = route.request().postDataJSON();
    decisions.push(body);
    const proposal = proposals.find((item) => item.id === body.p_proposal_id);
    proposal.status = body.p_decision;
    await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(proposal) });
  });

  page.on("dialog", (dialog) => dialog.accept());
  await seedSupabaseSession(page, { userId: ids.owner, email: "owner@example.test" });
  await page.goto("#admin", { waitUntil: "domcontentloaded" });
  await expect(page.getByRole("heading", { name: "Resumen general" })).toBeVisible({ timeout: 15000 });
  const nav = page.getByRole("navigation", { name: "Navegación administrativa" });
  await nav.getByRole("button", { name: "Propuestas" }).click();

  const returnedArticle = page.locator(".pps-proposal-row").filter({ hasText: "Fixture · Devolver a borrador" });
  await returnedArticle.getByRole("button", { name: "Devolver a borrador" }).click();
  await expect(returnedArticle.getByText("Borrador", { exact: true })).toBeVisible();
  await expect(returnedArticle.getByRole("button", { name: "Editar" })).toBeVisible();

  const rejectedArticle = page.locator(".pps-proposal-row").filter({ hasText: "Fixture · Rechazar propuesta" });
  await rejectedArticle.getByRole("button", { name: "Rechazar" }).click();
  await expect(rejectedArticle.getByText("Rechazada", { exact: true })).toBeVisible();

  expect(decisions).toEqual([
    { p_proposal_id: returnId, p_decision: "draft" },
    { p_proposal_id: rejectId, p_decision: "rejected" },
  ]);
});


test("Admin can save and edit only their own draft and cannot open voting", async ({ page }) => {
  const proposal = {
    id: "00000000-0000-4000-8000-000000000931",
    title: "Fixture · Borrador inicial",
    description: "Borrador sintético.",
    category: "prenda",
    image_url: null,
    image_path: null,
    status: "draft",
    starts_at: null,
    ends_at: null,
    results_published: false,
    created_by: ids.admin,
    created_at: "2026-01-04T00:00:00Z",
    updated_at: "2026-01-04T00:00:00Z",
  };
  const proposals = [];
  const options = [];
  await mockSupabase(page, {
    role: "admin",
    userId: ids.admin,
    fixtures: { participants: [], proposals, options, roles: roleRows("admin", ids.admin) },
  });

  const rpcCalls = [];
  const patches = [];
  await page.route("**/rest/v1/rpc/create_proposal_with_option", async (route) => {
    const body = route.request().postDataJSON();
    rpcCalls.push(body);
    Object.assign(proposal, {
      title: body.p_title,
      description: body.p_description,
      category: body.p_category,
      status: body.p_submit_for_review ? "pending_review" : "draft",
      image_url: body.p_image_url,
      image_path: body.p_image_path,
    });
    proposals.push(proposal);
    options.push({
      id: "00000000-0000-4000-8000-000000000932",
      proposal_id: proposal.id,
      label: "Voto por esta propuesta",
      description: "",
      sort_order: 0,
      created_by: ids.admin,
    });
    await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(proposal) });
  });
  await page.route("**/rest/v1/voting_proposals**", async (route) => {
    const request = route.request();
    if (request.method() !== "PATCH") return route.fallback();
    const url = new URL(request.url());
    const patch = request.postDataJSON();
    patches.push({ url: request.url(), patch });
    Object.assign(proposal, patch);
    await route.fulfill({ status: 204, body: "" });
  });

  await seedSupabaseSession(page, { userId: ids.admin, email: "admin@example.test" });
  await page.goto("#admin", { waitUntil: "domcontentloaded" });
  await expect(page.getByRole("heading", { name: "Resumen general" })).toBeVisible({ timeout: 15000 });
  const nav = page.getByRole("navigation", { name: "Navegación administrativa" });
  await nav.getByRole("button", { name: "Propuestas" }).click();

  await page.getByLabel("Nombre de la prenda").fill("Fixture · Borrador inicial");
  await page.getByLabel("Detalles del diseño").fill("Borrador sintético para edición.");
  await page.getByRole("button", { name: "Guardar borrador" }).click();

  await expect(page.getByText("Propuesta guardada como borrador.", { exact: false })).toBeVisible();
  expect(rpcCalls).toHaveLength(1);
  expect(rpcCalls[0].p_submit_for_review).toBe(false);
  const article = page.locator(".pps-proposal-row").filter({ hasText: "Fixture · Borrador inicial" });
  await expect(article.getByText("Borrador", { exact: true })).toBeVisible();
  await expect(article.getByRole("button", { name: "Editar borrador" })).toBeVisible();
  await expect(article.getByRole("button", { name: "Abrir votación" })).toHaveCount(0);

  await article.getByRole("button", { name: "Editar borrador" }).click();
  const dialog = page.getByRole("dialog", { name: "Editar propuesta" });
  await dialog.getByLabel("Título").fill("Fixture · Borrador editado por su autor");
  await dialog.getByLabel("Descripción").fill("Versión corregida por el mismo Admin.");
  await dialog.getByRole("button", { name: "Guardar propuesta" }).click();

  await expect(page.getByText("Propuesta actualizada.", { exact: false })).toBeVisible();
  expect(patches).toHaveLength(1);
  expect(new URL(patches[0].url).searchParams.get("id")).toBe("eq." + proposal.id);
  expect(new URL(patches[0].url).searchParams.get("created_by")).toBe("eq." + ids.admin);
  expect(patches[0].patch.title).toBe("Fixture · Borrador editado por su autor");
  expect(patches[0].patch.description).toBe("Versión corregida por el mismo Admin.");
  expect(patches[0].patch.status).toBeUndefined();
  await expect(page.locator(".pps-proposal-row").filter({ hasText: "Fixture · Borrador editado por su autor" })).toBeVisible();
});

test("Owner can edit the full school record while preserving its auth link field", async ({ page }) => {
  const participant = {
    id: "00000000-0000-4000-8000-000000000941",
    user_id: null,
    first_name: "Nombre",
    second_name: "Segundo",
    last_name: "Apellido",
    second_last_name: "Segundo Apellido",
    email: "old-student@example.test",
    group_name: "A",
    is_active: true,
    created_at: "2026-01-05T00:00:00Z",
  };
  await mockSupabase(page, {
    role: "owner",
    userId: ids.owner,
    fixtures: { participants: [participant], proposals: [], options: [], votes: [], roles: roleRows("owner", ids.owner), invites: [], audit: [] },
  });

  const patches = [];
  await page.route("**/rest/v1/participants**", async (route) => {
    const request = route.request();
    if (request.method() !== "PATCH") return route.fallback();
    const patch = request.postDataJSON();
    patches.push({ url: request.url(), patch });
    Object.assign(participant, patch);
    await route.fulfill({ status: 204, body: "" });
  });

  await seedSupabaseSession(page, { userId: ids.owner, email: "owner@example.test" });
  await page.goto("#admin", { waitUntil: "domcontentloaded" });
  await expect(page.getByRole("heading", { name: "Resumen general" })).toBeVisible({ timeout: 15000 });
  const nav = page.getByRole("navigation", { name: "Navegación administrativa" });
  await nav.getByRole("button", { name: "Participantes" }).click();

  await page.getByRole("button", { name: "Editar participante Nombre Segundo Apellido Segundo Apellido" }).click();
  const dialog = page.getByRole("dialog", { name: "Modificar participante" });
  await dialog.getByLabel("Primer nombre").fill("Nombre corregido");
  await dialog.getByLabel("Segundo nombre").fill("Segundo corregido");
  await dialog.getByLabel("Primer apellido").fill("Apellido corregido");
  await dialog.getByLabel("Segundo apellido").fill("Segundo Apellido corregido");
  await dialog.getByLabel("Correo").fill("new-school-email@example.test");
  await dialog.getByLabel("Grupo").selectOption("B");
  await dialog.getByLabel("Participante activo y habilitado").uncheck();
  await dialog.getByRole("button", { name: "Guardar cambios" }).click();

  await expect(page.getByRole("status").filter({ hasText: "Información del participante actualizada." })).toBeVisible();
  expect(patches).toHaveLength(1);
  expect(new URL(patches[0].url).searchParams.get("id")).toBe("eq." + participant.id);
  expect(patches[0].patch).toEqual({
    first_name: "Nombre corregido",
    second_name: "Segundo corregido",
    last_name: "Apellido corregido",
    second_last_name: "Segundo Apellido corregido",
    email: "new-school-email@example.test",
    group_name: "B",
    is_active: false,
  });
  expect(patches[0].patch.user_id).toBeUndefined();
});
