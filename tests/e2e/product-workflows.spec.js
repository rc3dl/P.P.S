import { test, expect } from "@playwright/test";
import { mockSupabase, seedSupabaseSession } from "./helpers/mock-supabase.js";

const studentId = "00000000-0000-4000-8000-000000000601";
const staffId = "00000000-0000-4000-8000-000000000901";
const participant = {
  id: "00000000-0000-4000-8000-000000000501",
  user_id: studentId,
  email: "student-fixture@example.test",
  first_name: "Ana",
  second_name: "María",
  last_name: "Pérez",
  second_last_name: "López",
  academic_year: null,
  group_name: "12 ° A",
  is_active: true,
  created_at: "2026-01-04T12:00:00Z",
};
const votingProposal = {
  id: "00000000-0000-4000-8000-000000000001",
  title: "Fixture · propuesta abierta",
  description: "Propuesta sintética para validar el envío de votos.",
  category: "prenda",
  image_url: null,
  status: "open",
  starts_at: null,
  ends_at: null,
  created_at: "2026-01-01T00:00:00Z",
};
const votingOption = {
  id: "00000000-0000-4000-8000-000000000101",
  proposal_id: votingProposal.id,
  label: "Opción de prueba",
  description: null,
  sort_order: 0,
};




test("unlinked authenticated Student can complete the profile themselves without staff approval", async ({ page }) => {
  const unlinkedStudentId = "00000000-0000-4000-8000-000000000602";
  const mock = await mockSupabase(page, {
    role: "student",
    userId: unlinkedStudentId,
    fixtures: { participants: [] },
  });
  await seedSupabaseSession(page, { userId: unlinkedStudentId, email: "unlinked.student@example.test" });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("#inicio", { waitUntil: "domcontentloaded" });

  await expect(page.getByRole("heading", { name: /Completa tus datos de estudiante/ })).toBeVisible();
  await expect(page.getByLabel("Primer nombre")).toBeVisible();
  await page.getByLabel("Primer nombre").fill("María");
  await page.getByLabel("Segundo nombre").fill("Elena");
  await page.getByLabel("Primer apellido").fill("García");
  await page.getByLabel("Segundo apellido").fill("López");
  await page.getByLabel("Grupo").selectOption("Ñ");
  await page.getByRole("button", { name: "Completar registro y continuar" }).click();

  await expect(page.getByRole("heading", { name: /Hola, María/ })).toBeVisible();
  await expect(page.getByText("Grupo Ñ")).toBeVisible();
  const registrationCall = mock.rpcCalls.find(call => call.name === "register_student_participant");
  expect(registrationCall).toBeTruthy();
  expect(registrationCall.body).toMatchObject({
    p_first_name: "María",
    p_second_name: "Elena",
    p_last_name: "García",
    p_second_last_name: "López",
    p_group_name: "Ñ",
  });
  expect(mock.data.participants).toHaveLength(1);
  expect(mock.data.participants[0]).toMatchObject({
    user_id: unlinkedStudentId,
    email: "unlinked.student@example.test",
    is_active: true,
    group_name: "Ñ",
  });
  expect(mock.requests.every(request => request.intercepted)).toBe(true);
});

test("student can correct own names and choose Ñ without editing protected fields", async ({ page }) => {
  const mock = await mockSupabase(page, {
    role: "student",
    userId: studentId,
    fixtures: { participants: [{ ...participant }] },
  });
  await seedSupabaseSession(page, { userId: studentId, email: participant.email });
  await page.goto("#inicio", { waitUntil: "domcontentloaded" });

  await expect(page.locator(".canyon-card-description")).toContainText("Grupo");
  await page.getByRole("button", { name: "Editar mi perfil" }).click();
  const editor = page.locator(".student-profile-editor");
  await expect(editor).toBeVisible();
  await expect(editor.getByLabel("Grupo")).toHaveValue("A");

  await editor.getByLabel("Primer nombre").fill("Ana Lucía");
  await editor.getByLabel("Primer apellido").fill("Pérez García");
  await editor.getByLabel("Grupo").selectOption("Ñ");
  await editor.getByRole("button", { name: "Guardar perfil" }).click();

  await expect(page.getByRole("status")).toContainText("Perfil actualizado");
  expect(mock.rpcCalls.some(call =>
    call.name === "update_own_student_profile" &&
    call.body.p_group_name === "Ñ" &&
    call.body.p_first_name === "Ana Lucía" &&
    call.body.p_last_name === "Pérez García"
  )).toBe(true);
  expect(mock.rpcCalls.every(call => !("p_academic_year" in call.body))).toBe(true);
});



test("active Student can submit a vote without a comment and receives a pending confirmation", async ({ page }) => {
  const mock = await mockSupabase(page, {
    role: "student",
    userId: studentId,
    fixtures: { participants: [{ ...participant }], proposals: [votingProposal], options: [votingOption] },
  });
  await seedSupabaseSession(page, { userId: studentId, email: participant.email });
  await page.goto("#votaciones", { waitUntil: "domcontentloaded" });

  const card = page.locator(".public-proposal-card").filter({ hasText: votingProposal.title });
  await expect(card).toBeVisible();
  await card.getByRole("button", { name: "Enviar voto para revisión" }).click();

  await expect(card.locator(".public-vote-state")).toContainText("Voto pendiente de revisión");
  expect(mock.data.votes).toHaveLength(1);
  expect(mock.data.votes[0].status).toBe("pending");
  expect(mock.data.votes[0].comment).toBeNull();
});

test("active Student can submit an optional vote comment", async ({ page }) => {
  const mock = await mockSupabase(page, {
    role: "student",
    userId: studentId,
    fixtures: { participants: [{ ...participant }], proposals: [votingProposal], options: [votingOption] },
  });
  await seedSupabaseSession(page, { userId: studentId, email: participant.email });
  await page.goto("#votaciones", { waitUntil: "domcontentloaded" });

  const card = page.locator(".public-proposal-card").filter({ hasText: votingProposal.title });
  await expect(card).toBeVisible();
  await card.getByLabel(/¿Quieres dejar un comentario/).fill("Me gusta esta propuesta.");
  await card.getByRole("button", { name: "Enviar voto para revisión" }).click();

  await expect(card.locator(".public-vote-state")).toContainText("Voto pendiente de revisión");
  expect(mock.data.votes).toHaveLength(1);
  expect(mock.data.votes[0].comment).toBe("Me gusta esta propuesta.");
});

test("duplicate vote conflict is reconciled with the already registered vote", async ({ page }) => {
  const mock = await mockSupabase(page, {
    role: "student",
    userId: studentId,
    fixtures: { participants: [{ ...participant }], proposals: [votingProposal], options: [votingOption] },
    duplicateVoteConflict: true,
  });
  await seedSupabaseSession(page, { userId: studentId, email: participant.email });
  await page.goto("#votaciones", { waitUntil: "domcontentloaded" });

  const card = page.locator(".public-proposal-card").filter({ hasText: votingProposal.title });
  await expect(card).toBeVisible();

  const submitVote = card.getByRole("button", { name: "Enviar voto para revisión" });
  await expect(submitVote).toBeEnabled();
  await submitVote.click();

  await expect(card.locator(".public-vote-feedback")).toContainText("Tu voto para esta propuesta ya está registrado.");
  await expect(card.locator(".public-vote-state")).toContainText("Voto pendiente de revisión");
  expect(mock.voteInserts).toHaveLength(1);
  expect(mock.voteInserts[0].comment).toBeNull();
});

test("Admin cannot vote even if linked to an active participant", async ({ page }) => {
  const adminParticipant = { ...participant, user_id: staffId, email: "admin-fixture@example.test" };
  const mock = await mockSupabase(page, {
    role: "admin",
    userId: staffId,
    fixtures: { participants: [adminParticipant], proposals: [votingProposal], options: [votingOption] },
  });
  await seedSupabaseSession(page, { userId: staffId, email: adminParticipant.email });
  await page.goto("#votaciones", { waitUntil: "domcontentloaded" });

  await expect(page.getByText("Las votaciones están disponibles únicamente para cuentas de estudiante.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Enviar voto para revisión" })).toHaveCount(0);
  expect(mock.requests.some(request => request.path === "/rest/v1/votes" && request.method === "GET")).toBe(false);
});

test("Co-owner cannot vote even if linked to an active participant", async ({ page }) => {
  const coownerParticipant = { ...participant, user_id: staffId, email: "coowner-fixture@example.test" };
  const mock = await mockSupabase(page, {
    role: "coowner",
    userId: staffId,
    fixtures: { participants: [coownerParticipant], proposals: [votingProposal], options: [votingOption] },
  });
  await seedSupabaseSession(page, { userId: staffId, email: coownerParticipant.email });
  await page.goto("#votaciones", { waitUntil: "domcontentloaded" });

  await expect(page.getByText("Las votaciones están disponibles únicamente para cuentas de estudiante.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Enviar voto para revisión" })).toHaveCount(0);
  expect(mock.requests.some(request => request.path === "/rest/v1/votes" && request.method === "GET")).toBe(false);
});

test("Co-owner receives a first-use tutorial and can reopen it from Help", async ({ page }) => {
  await mockSupabase(page, { role: "coowner", userId: staffId });
  await seedSupabaseSession(page, { userId: staffId, email: "coowner-fixture@example.test" });
  await page.goto("#admin", { waitUntil: "domcontentloaded" });

  const dialog = page.getByRole("dialog", { name: "Bienvenido a P.P.S." });
  await expect(dialog).toBeVisible({ timeout: 15000 });
  await dialog.getByRole("button", { name: "Siguiente" }).click();
  await expect(page.getByRole("dialog", { name: "Gestiona participantes" })).toBeVisible();
  await page.getByRole("button", { name: "Cerrar tutorial" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);

  await page.getByRole("button", { name: "Ayuda / Tutorial" }).click();
  await expect(page.getByRole("dialog", { name: "Bienvenido a P.P.S." })).toBeVisible();
  for (let step = 0; step < 5; step += 1) {
    await page.getByRole("button", { name: "Siguiente" }).click();
  }
  await page.getByRole("button", { name: "Finalizar tutorial" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  expect(await page.evaluate(() => localStorage.getItem("pps-coowner-tutorial-v1:00000000-0000-4000-8000-000000000901"))).toBe("completed");

  await page.reload({ waitUntil: "domcontentloaded" });
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.getByRole("button", { name: "Ayuda / Tutorial" }).click();
  await expect(page.getByRole("dialog", { name: "Bienvenido a P.P.S." })).toBeVisible();
});

test("staff can save and activate their own proposal without Owner approval", async ({ page }) => {
  const mock = await mockSupabase(page, { role: "coowner", userId: staffId });
  await seedSupabaseSession(page, { userId: staffId, email: "coowner-fixture@example.test" });
  page.on("dialog", dialog => dialog.accept());
  await page.goto("#admin", { waitUntil: "domcontentloaded" });

  await expect(page.getByRole("dialog", { name: "Bienvenido a P.P.S." })).toBeVisible({ timeout: 15000 });
  await page.getByRole("button", { name: "Cerrar tutorial" }).click();
  const nav = page.getByRole("navigation", { name: "Navegación administrativa" });
  await nav.getByRole("button", { name: "Propuestas" }).click();

  const title = "Propuesta de prueba funcional";
  await page.getByLabel("Nombre de la prenda").fill(title);
  await page.getByLabel("Detalles del diseño").fill("Descripción sintética para probar el ciclo de revisión.");
  await page.getByRole("button", { name: "Vista previa" }).click();
  await expect(page.getByRole("article", { name: "Vista previa de la propuesta" })).toContainText(title);

  await page.getByRole("button", { name: "Guardar borrador" }).click();
  await expect(page.getByText(title, { exact: true })).toBeVisible();
  expect(mock.rpcCalls.some(call => call.name === "create_proposal_with_option" && call.body.p_title === title)).toBe(true);

  await expect(page.getByText(/Owner decidirá cuándo abrir la votación/)).toBeVisible();
  const proposalCard = page.locator(".pps-proposal-row").filter({ hasText: title });
  await proposalCard.getByRole("button", { name: "Habilitar propuesta" }).click();
  await expect(proposalCard.locator(".pps-status")).toHaveText("Habilitada (estado anterior)");
  expect(mock.rpcCalls.some(call => call.name === "activate_proposal" && call.body.p_proposal_id)).toBe(true);
  expect(mock.rpcCalls.some(call => call.name === "submit_proposal_for_review")).toBe(false);
  await expect(page.getByRole("button", { name: "Aprobar", exact: true })).toHaveCount(0);
});

test("staff replaces a proposal image and removes the previous owned file", async ({ page }) => {
  const proposal = {
    id: "00000000-0000-4000-8000-000000000711",
    title: "Propuesta con imagen previa",
    description: "Fixture para la limpieza de imágenes.",
    category: "prenda",
    image_url: "https://arkojjyaqufiztrycksl.supabase.co/storage/v1/object/public/proposal-images/proposals/" + staffId + "/previous.png",
    status: "draft",
    starts_at: null,
    ends_at: null,
    results_published: false,
    created_by: staffId,
    created_at: "2026-01-04T12:00:00Z",
    updated_at: "2026-01-04T12:00:00Z",
  };
  const option = {
    id: "00000000-0000-4000-8000-000000000712",
    proposal_id: proposal.id,
    label: "Voto por esta propuesta",
    description: "",
    sort_order: 0,
  };
  const mock = await mockSupabase(page, {
    role: "coowner",
    userId: staffId,
    fixtures: { proposals: [proposal], options: [option] },
  });
  await seedSupabaseSession(page, { userId: staffId, email: "coowner-fixture@example.test" });
  await page.goto("#admin", { waitUntil: "domcontentloaded" });
  await expect(page.getByRole("dialog", { name: "Bienvenido a P.P.S." })).toBeVisible({ timeout: 15000 });
  await page.getByRole("button", { name: "Cerrar tutorial" }).click();
  await page.getByRole("navigation", { name: "Navegación administrativa" })
    .getByRole("button", { name: "Propuestas" }).click();

  const card = page.locator(".pps-proposal-row").filter({ hasText: proposal.title });
  await card.getByRole("button", { name: "Editar" }).click();
  const editor = page.getByRole("dialog", { name: "Editar propuesta" });
  await editor.locator('input[type="file"]').setInputFiles({
    name: "replacement.png",
    mimeType: "image/png",
    buffer: Buffer.from("synthetic-png-file"),
  });
  await editor.getByRole("button", { name: "Guardar propuesta" }).click();

  await expect(page.getByText("Propuesta actualizada.")).toBeVisible();
  expect(mock.storageUploads).toHaveLength(1);
  expect(mock.storageUploads[0]).toMatch(new RegExp("^proposals/" + staffId + "/.*[.]png$"));
  expect(mock.storageDeletes).toEqual([
    "proposals/" + staffId + "/previous.png",
  ]);
  expect(mock.data.proposals[0].image_url).toContain(mock.storageUploads[0]);
});

test("Owner can activate a legacy pending proposal and open the voting without a review gate", async ({ page }) => {
  const proposal = {
    id: "00000000-0000-4000-8000-000000000701",
    title: "Propuesta pendiente para Owner",
    description: "Fixture de revisión.",
    category: "prenda",
    image_url: null,
    status: "pending_review",
    starts_at: null,
    ends_at: null,
    results_published: false,
    created_by: "00000000-0000-4000-8000-000000000801",
    submitted_at: "2026-01-04T12:00:00Z",
    reviewed_at: null,
    reviewed_by: null,
    review_note: null,
    created_at: "2026-01-04T12:00:00Z",
    updated_at: "2026-01-04T12:00:00Z",
  };
  const option = {
    id: "00000000-0000-4000-8000-000000000702",
    proposal_id: proposal.id,
    label: "Opción inicial",
    description: "",
    sort_order: 0,
  };
  const mock = await mockSupabase(page, {
    role: "owner",
    userId: staffId,
    fixtures: { proposals: [proposal], options: [option] },
  });
  await seedSupabaseSession(page, { userId: staffId, email: "owner-fixture@example.test" });
  page.on("dialog", dialog => dialog.accept());
  await page.goto("#admin", { waitUntil: "domcontentloaded" });
  await expect(page.getByRole("heading", { name: "Resumen general" })).toBeVisible({ timeout: 15000 });
  await page.getByRole("navigation", { name: "Navegación administrativa" })
    .getByRole("button", { name: "Propuestas" }).click();

  const proposalCard = page.locator(".pps-proposal-row").filter({ hasText: proposal.title });
  await expect(proposalCard.locator(".pps-status")).toHaveText("Lista para habilitar (estado anterior)");
  await proposalCard.getByRole("button", { name: "Habilitar propuesta" }).click();
  await expect(proposalCard.locator(".pps-status")).toHaveText("Habilitada (estado anterior)");
  expect(mock.rpcCalls.some(call => call.name === "activate_proposal" && call.body.p_proposal_id === proposal.id)).toBe(true);

  await proposalCard.getByRole("button", { name: "Abrir votación" }).click();
  await expect(proposalCard.locator(".pps-status")).toHaveText("Abierta / Publicada");
  expect(mock.rpcCalls.some(call => call.name === "set_proposal_status" && call.body.p_status === "open")).toBe(true);
});


test("Co-owner can correct a participant profile without changing email or activation", async ({ page }) => {
  const staffParticipant = {
    ...participant,
    id: "00000000-0000-4000-8000-000000000502",
    user_id: null,
    email: "managed-student@example.test",
    academic_year: null,
  };
  const mock = await mockSupabase(page, {
    role: "coowner",
    userId: staffId,
    fixtures: { participants: [staffParticipant] },
  });
  await seedSupabaseSession(page, { userId: staffId, email: "coowner-fixture@example.test" });
  await page.goto("#admin", { waitUntil: "domcontentloaded" });
  await expect(page.getByRole("dialog", { name: "Bienvenido a P.P.S." })).toBeVisible({ timeout: 15000 });
  await page.getByRole("button", { name: "Cerrar tutorial" }).click();
  const nav = page.getByRole("navigation", { name: "Navegación administrativa" });
  await nav.getByRole("button", { name: "Participantes" }).click();

  await page.getByRole("button", { name: "Editar Ana María Pérez López" }).click();
  const editDialog = page.getByRole("dialog", { name: "Modificar participante" });
  await expect(editDialog).toBeVisible();
  await expect(editDialog.getByLabel("Correo vinculado")).toHaveValue("managed-student@example.test");
  await expect(editDialog.getByLabel("Correo vinculado")).toHaveAttribute("readonly");
  await expect(editDialog.getByLabel("Participante activo y habilitado")).toHaveCount(0);

  await editDialog.getByLabel("Primer nombre").fill("María Elena");
  await editDialog.getByLabel("Grado / año").selectOption("12°");
  await editDialog.getByLabel("Grupo").selectOption("Ñ");
  await editDialog.getByRole("button", { name: "Guardar cambios" }).click();

  expect(mock.rpcCalls.some(call =>
    call.name === "update_participant_profile" &&
    call.body.p_first_name === "María Elena" &&
    call.body.p_group_name === "Ñ" &&
    call.body.p_is_active === null &&
    !("p_email" in call.body)
  )).toBe(true);
  await expect(page.getByText("Perfil del participante actualizado y registrado.")).toBeVisible();
});

test("CSV import shows a preview before adding new participants", async ({ page }) => {
  const mock = await mockSupabase(page, { role: "owner", userId: staffId });
  await seedSupabaseSession(page, { userId: staffId, email: "owner-fixture@example.test" });
  await page.goto("#admin", { waitUntil: "domcontentloaded" });
  await expect(page.getByRole("heading", { name: "Resumen general" })).toBeVisible({ timeout: 15000 });
  await page.getByRole("navigation", { name: "Navegación administrativa" })
    .getByRole("button", { name: "Participantes" }).click();

  const csv = [
    "primer_nombre,segundo_nombre,primer_apellido,segundo_apellido,correo,grado,grupo",
    "Lucía,María,Gómez,Ruiz,lucia.fixture@example.test,12°,Ñ",
  ].join("\n");
  await page.locator('input[type="file"][accept*=".csv"]').setInputFiles({
    name: "participantes.csv",
    mimeType: "text/csv",
    buffer: Buffer.from(csv, "utf8"),
  });
  const preview = page.getByRole("dialog", { name: "Vista previa de participantes" });
  await expect(preview).toBeVisible();
  await expect(preview).toContainText("Lucía María Gómez Ruiz");
  await expect(preview).toContainText("12°");
  await expect(preview).toContainText("Ñ");
  expect(mock.requests.some(request => request.method === "POST" && request.path === "/rest/v1/participants")).toBe(false);

  await preview.getByRole("button", { name: "Confirmar importación" }).click();
  await expect(page.getByText("Se importaron 1 participantes.")).toBeVisible();
  expect(mock.requests.some(request => request.method === "POST" && request.path === "/rest/v1/participants")).toBe(true);
});

test("CSV import refuses an email that already exists", async ({ page }) => {
  const existing = { ...participant, email: "duplicate.fixture@example.test" };
  const mock = await mockSupabase(page, {
    role: "owner",
    userId: staffId,
    fixtures: { participants: [existing] },
  });
  await seedSupabaseSession(page, { userId: staffId, email: "owner-fixture@example.test" });
  await page.goto("#admin", { waitUntil: "domcontentloaded" });
  await page.getByRole("navigation", { name: "Navegación administrativa" })
    .getByRole("button", { name: "Participantes" }).click();

  const csv = [
    "primer_nombre,segundo_nombre,primer_apellido,segundo_apellido,correo,grado,grupo",
    "Otra,Ana,Gómez,Ruiz,duplicate.fixture@example.test,12°,A",
  ].join("\n");
  await page.locator('input[type="file"][accept*=".csv"]').setInputFiles({
    name: "duplicado.csv",
    mimeType: "text/csv",
    buffer: Buffer.from(csv, "utf8"),
  });
  await expect(page.getByText(/ya existe en el directorio/i)).toBeVisible();
  expect(mock.requests.some(request => request.method === "POST" && request.path === "/rest/v1/participants")).toBe(false);
});


test("student vote stamps use distinct symbols for approved, pending and rejected votes", async ({ page }, testInfo) => {
  const statuses = ["approved", "pending", "rejected"];
  const proposals = statuses.map((status, index) => ({
    ...votingProposal,
    id: `00000000-0000-4000-8000-00000000073${index + 3}`,
    title: `Fixture · voto ${status}`,
    category: "prenda",
  }));
  const options = proposals.map((proposal, index) => ({
    ...votingOption,
    id: `00000000-0000-4000-8000-00000000075${index + 3}`,
    proposal_id: proposal.id,
  }));
  const votes = statuses.map((status, index) => ({
    id: `00000000-0000-4000-8000-00000000076${index + 3}`,
    proposal_id: proposals[index].id,
    option_id: options[index].id,
    user_id: studentId,
    status,
    comment: null,
    created_at: "2026-01-06T12:00:00Z",
  }));
  const mock = await mockSupabase(page, {
    role: "student",
    userId: studentId,
    fixtures: { participants: [{ ...participant }], proposals, options, votes },
  });
  await seedSupabaseSession(page, { userId: studentId, email: participant.email });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("#votaciones/prenda", { waitUntil: "domcontentloaded" });

  const symbols = [];
  for (const status of statuses) {
    const card = page.locator(".public-proposal-card").filter({ hasText: `Fixture · voto ${status}` });
    await expect(card).toBeVisible();
    await expect(card.locator(".public-vote-state")).toContainText(
      status === "approved" ? "Voto aprobado" :
        status === "rejected" ? "Voto rechazado" : "Voto pendiente de revisión"
    );
    const stamp = card.locator(".pps-vote-stamp");
    await expect(stamp).toHaveAttribute("data-status", status);
    symbols.push(await stamp.locator("svg").innerHTML());
  }
  expect(new Set(symbols).size, "each vote state needs its own semantic glyph").toBe(3);
  await page.screenshot({ path: testInfo.outputPath("vote-status-stamps-mobile-390.png"), fullPage: true });
  expect(mock.requests.every(request => request.intercepted)).toBe(true);
});
