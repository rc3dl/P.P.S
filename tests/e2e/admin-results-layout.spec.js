import fs from "node:fs";
import path from "node:path";
import { test, expect } from "@playwright/test";
import { mockSupabase, seedSupabaseSession } from "./helpers/mock-supabase.js";

const OWNER = "00000000-0000-4000-8000-000000000901";
const LONG_TITLE = "Propuesta institucional de vestuario para la generación con una descripción extensa que debe adaptarse sin invadir el contador ni salirse de la tarjeta";
const PROPOSALS = [
  {
    id: "00000000-0000-4000-8000-000000000951",
    title: "Propuesta sin votos",
    category: "prenda",
    description: "Fixture sintético con cero votos aprobados.",
    image_url: null,
    status: "open",
    starts_at: null,
    ends_at: null,
    results_published: false,
    created_by: OWNER,
    created_at: "2026-12-14T12:00:00Z",
    updated_at: "2026-12-14T12:00:00Z",
  },
  {
    id: "00000000-0000-4000-8000-000000000952",
    title: "Propuesta con un voto",
    category: "prenda",
    description: "Fixture sintético con un voto aprobado.",
    image_url: null,
    status: "open",
    starts_at: null,
    ends_at: null,
    results_published: false,
    created_by: OWNER,
    created_at: "2026-12-14T12:01:00Z",
    updated_at: "2026-12-14T12:01:00Z",
  },
  {
    id: "00000000-0000-4000-8000-000000000953",
    title: LONG_TITLE,
    category: "prenda",
    description: "Fixture sintético de volumen para comprobar el ancho del contenido.",
    image_url: null,
    status: "open",
    starts_at: null,
    ends_at: null,
    results_published: false,
    created_by: OWNER,
    created_at: "2026-12-14T12:02:00Z",
    updated_at: "2026-12-14T12:02:00Z",
  },
];
const VIEWPORTS = [
  { name: "mobile-360", width: 360, height: 640 },
  { name: "mobile-390", width: 390, height: 844 },
  { name: "mobile-430", width: 430, height: 932 },
  { name: "tablet-portrait-768", width: 768, height: 1024 },
  { name: "tablet-landscape-1024", width: 1024, height: 768 },
  { name: "laptop-1366", width: 1366, height: 768 },
  { name: "desktop-1440", width: 1440, height: 900 },
  { name: "desktop-wide-1920", width: 1920, height: 1080 },
  { name: "mobile-narrow-320", width: 320, height: 640 },
];

test("Owner result distribution cards keep safe insets and non-overlapping geometry across responsive viewports", async ({ page }, testInfo) => {
  const now = new Date().toISOString();
  const mock = await mockSupabase(page, {
    role: "owner",
    userId: OWNER,
    fixtures: {
      proposals: PROPOSALS,
      options: [],
      participants: [],
      votes: [
        {
          id: "00000000-0000-4000-8000-000000000961",
          proposal_id: PROPOSALS[1].id,
          option_id: "00000000-0000-4000-8000-000000000971",
          user_id: "00000000-0000-4000-8000-000000000981",
          status: "approved",
          comment: null,
          created_at: now,
        },
        {
          id: "00000000-0000-4000-8000-000000000962",
          proposal_id: PROPOSALS[2].id,
          option_id: "00000000-0000-4000-8000-000000000972",
          user_id: "00000000-0000-4000-8000-000000000982",
          status: "pending",
          comment: null,
          created_at: now,
        },
      ],
      tallies: [
        { proposal_id: PROPOSALS[0].id, option_id: "00000000-0000-4000-8000-000000000970", vote_count: 0 },
        { proposal_id: PROPOSALS[1].id, option_id: "00000000-0000-4000-8000-000000000971", vote_count: 1 },
        { proposal_id: PROPOSALS[2].id, option_id: "00000000-0000-4000-8000-000000000972", vote_count: 1284 },
      ],
      invites: [],
      roles: [{ user_id: OWNER, role: "owner", assigned_by: OWNER, created_at: "2026-01-01T00:00:00Z" }],
      audit: [],
    },
  });
  await seedSupabaseSession(page, { userId: OWNER, email: "owner-results-layout@example.test" });
  const pageErrors = [];
  page.on("pageerror", error => pageErrors.push(error.message));

  await page.goto("#admin", { waitUntil: "domcontentloaded" });
  await expect(page.locator(".pps-admin-shell")).toBeVisible();
  const nav = page.getByRole("navigation", { name: "Navegación administrativa" });
  await nav.getByRole("button", { name: "Votaciones y resultados" }).click();
  await expect(page.getByRole("heading", { name: "Votaciones y resultados", level: 1 })).toBeVisible();
  const cards = page.locator(".pps-result-card");
  await expect(cards).toHaveCount(3);

  const zeroCard = cards.filter({ has: page.getByRole("heading", { name: "Propuesta sin votos" }) });
  const oneCard = cards.filter({ has: page.getByRole("heading", { name: "Propuesta con un voto" }) });
  const manyCard = cards.filter({ has: page.getByRole("heading", { name: LONG_TITLE }) });
  await expect(zeroCard.locator(".pps-result-card-head > strong")).toContainText("0");
  await expect(oneCard.locator(".pps-result-card-head > strong")).toContainText("1");
  const formattedMany = await page.evaluate(value => new Intl.NumberFormat("es-PA").format(value), 1284);
  await expect(manyCard.locator(".pps-result-card-head > strong")).toContainText(formattedMany);
  await expect(manyCard.locator(".pps-result-card-head h3")).toBeVisible();
  await expect(zeroCard.locator(".pps-result-bar > div b")).toHaveText("0%");
  await expect(oneCard.locator(".pps-result-bar > div b")).toHaveText("0%");
  await expect(manyCard.locator(".pps-result-bar > div b")).toHaveText("100%");

  for (const viewport of VIEWPORTS) {
    await page.setViewportSize({ width: viewport.width, height: viewport.height });
    await page.evaluate(() => document.fonts.ready);
    if (viewport.width <= 760) {
      const mobileNavLabelSizes = await nav.locator(".pps-admin-nav-copy strong").evaluateAll(nodes =>
        nodes.map(node => Number.parseFloat(getComputedStyle(node).fontSize))
      );
      expect(mobileNavLabelSizes.length, viewport.name + " administrative destinations remain visible").toBeGreaterThan(0);
      for (const size of mobileNavLabelSizes) {
        expect(size, viewport.name + " administrative navigation labels remain at least 10px").toBeGreaterThanOrEqual(10);
      }
    }
    const metrics = await cards.evaluateAll(nodes => nodes.map(card => {
      const rect = node => {
        const value = node.getBoundingClientRect();
        return { left: value.left, right: value.right, top: value.top, bottom: value.bottom, width: value.width, height: value.height };
      };
      const style = getComputedStyle(card);
      const heading = card.querySelector(".pps-result-card-head");
      const title = card.querySelector(".pps-result-card-head h3");
      const count = card.querySelector(".pps-result-card-head > strong");
      const track = card.querySelector(".pps-result-bar > i");
      const fill = track?.querySelector("span");
      return {
        card: rect(card),
        heading: rect(heading),
        title: rect(title),
        count: rect(count),
        track: rect(track),
        fill: fill ? rect(fill) : null,
        percentage: Number.parseFloat(card.querySelector(".pps-result-bar>div b").textContent),
        paddingLeft: Number.parseFloat(style.paddingLeft),
        paddingRight: Number.parseFloat(style.paddingRight),
        paddingTop: Number.parseFloat(style.paddingTop),
        paddingBottom: Number.parseFloat(style.paddingBottom),
        scrollWidth: card.scrollWidth,
        clientWidth: card.clientWidth,
        titleCountOverlap: (() => { const a=rect(title), b=rect(count); return a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top; })(),
        barLabelOverlap: (() => { const label=rect(card.querySelector(".pps-result-bar>div span")), value=rect(card.querySelector(".pps-result-bar>div b")); return label.left < value.right && label.right > value.left && label.top < value.bottom && label.bottom > value.top; })(),
        fillPercent: (() => { const width=fill?.getBoundingClientRect().width||0, trackWidth=track?.getBoundingClientRect().width||0; return trackWidth?width/trackWidth*100:0; })(),
      };
    }));
    for (const item of metrics) {
      expect(item.paddingLeft, viewport.name + " left inset").toBeGreaterThanOrEqual(12);
      expect(item.paddingRight, viewport.name + " right inset").toBeGreaterThanOrEqual(12);
      expect(item.paddingTop, viewport.name + " top inset").toBeGreaterThanOrEqual(12);
      expect(item.paddingBottom, viewport.name + " bottom inset").toBeGreaterThanOrEqual(12);
      expect(item.barLabelOverlap, viewport.name + " progress label and percentage do not overlap").toBe(false);
      expect(Math.abs(item.fillPercent-item.percentage), viewport.name + " bar width represents its displayed percentage").toBeLessThanOrEqual(1);
      expect(item.heading.left, viewport.name + " heading starts inside card padding").toBeGreaterThanOrEqual(item.card.left + item.paddingLeft - 1);
      expect(item.heading.right, viewport.name + " heading ends inside card padding").toBeLessThanOrEqual(item.card.right - item.paddingRight + 1);
      expect(item.track.left, viewport.name + " bar starts inside card padding").toBeGreaterThanOrEqual(item.card.left + item.paddingLeft - 1);
      expect(item.track.right, viewport.name + " bar ends inside card padding").toBeLessThanOrEqual(item.card.right - item.paddingRight + 1);
      expect(item.titleCountOverlap, viewport.name + " title and approved count do not overlap").toBe(false);
      expect(item.scrollWidth, viewport.name + " result card has no internal horizontal overflow").toBeLessThanOrEqual(item.clientWidth + 1);
      expect(item.fill.width, viewport.name + " progress fill stays within its track").toBeLessThanOrEqual(item.track.width + 1);
    }
    if (viewport.width <= 560) {
      const reviewActionHeights = await page.locator(".pps-vote-review-actions button").evaluateAll(nodes =>
        nodes.map(node => node.getBoundingClientRect().height)
      );
      expect(reviewActionHeights.length, viewport.name + " exposes moderation actions").toBeGreaterThan(0);
      expect(reviewActionHeights.every(height => height >= 44), viewport.name + " moderation actions keep 44px touch targets: " + JSON.stringify(reviewActionHeights)).toBe(true);
    }
    const documentWidth = await page.evaluate(() => document.documentElement.scrollWidth);
    expect(documentWidth, viewport.name + " document has no horizontal overflow").toBeLessThanOrEqual(viewport.width + 1);
    const screenshotName = "admin-owner-results-card-insets-" + viewport.name + ".png";
    fs.mkdirSync(path.resolve("test-results/visual-module-coverage"), { recursive: true });
    await page.screenshot({
      path: path.resolve("test-results/visual-module-coverage", screenshotName),
      fullPage: true,
      animations: "disabled",
    });
    await page.screenshot({
      path: testInfo.outputPath(screenshotName),
      fullPage: true,
      animations: "disabled",
    });
  }

  expect(pageErrors).toEqual([]);
  expect(mock.rpcCalls.some(call => call.name === "admin_vote_dashboard_summary")).toBe(true);
  expect(mock.requests.every(request => request.intercepted)).toBe(true);
});

test("Owner proposal category selector reuses the canonical visible artwork", async ({ page }) => {
  const mock=await mockSupabase(page,{
    role:"owner",
    userId:OWNER,
    fixtures:{
      roles:[{user_id:OWNER,role:"owner",assigned_by:OWNER,created_at:"2026-01-01T00:00:00Z"}],
      proposals:PROPOSALS,
      options:[],
      participants:[],
      votes:[],
      invites:[],
      audit:[],
    },
  });
  await seedSupabaseSession(page,{userId:OWNER,email:"owner-category-artwork@example.test"});
  await page.goto("#admin",{waitUntil:"domcontentloaded"});
  await expect(page.locator(".pps-admin-shell")).toBeVisible();
  const nav=page.getByRole("navigation",{name:"Navegación administrativa"});
  await nav.getByRole("button",{name:/Propuestas/}).click();
  await expect(page.getByRole("heading",{name:"Crear una propuesta"})).toBeVisible();

  const categories=["prenda","nombre","libre"];
  const artworks=page.locator(".pps-category-choice .pps-category-art");
  await expect(artworks).toHaveCount(3);
  for(const category of categories){
    const artwork=page.locator(".pps-category-choice .pps-category-art-"+category);
    await expect(artwork).toBeVisible();
    await expect(artwork.locator("svg")).toBeVisible();
    await expect(artwork.locator(".pps-category-art-index")).toHaveCount(0);
    await expect(artwork.locator(".pps-art-number")).toHaveCount(0);
    if(category==="nombre") await expect(artwork.locator(".pps-art-monogram")).toHaveText("N");
    const geometry=await artwork.locator("svg").evaluate(svg=>{
      const rect=svg.getBoundingClientRect();
      return {
        width:rect.width,
        height:rect.height,
        marks:svg.querySelectorAll("path,rect,circle,ellipse,text").length,
        visibleFill:[...svg.querySelectorAll("path,rect,circle,ellipse")].some(node=>{
          const style=getComputedStyle(node);
          return style.display!=="none"&&style.visibility!=="hidden"&&style.fill!=="none";
        }),
      };
    });
    expect(geometry.width,"category art width: "+category).toBeGreaterThan(0);
    expect(geometry.height,"category art height: "+category).toBeGreaterThan(0);
    expect(geometry.marks,"category art geometry: "+category).toBeGreaterThan(0);
    expect(geometry.visibleFill,"category art must have visible painted geometry: "+category).toBe(true);
  }

  await page.goto("#votaciones/prenda",{waitUntil:"domcontentloaded"});
  const publicArtwork=page.locator(".pps-category-jump .pps-category-art-prenda");
  await expect(publicArtwork.locator("svg .pps-art-piece")).toBeVisible();
  expect(mock.requests.every(request=>request.intercepted)).toBe(true);
});


test("Owner dashboard explains when active participants have no usable group distribution", async ({ page }) => {
  const participantId = "00000000-0000-4000-8000-000000000961";
  const studentUserId = "00000000-0000-4000-8000-000000000962";
  const mock = await mockSupabase(page, {
    role: "owner",
    userId: OWNER,
    fixtures: {
      participants: [{
        id: participantId,
        user_id: studentUserId,
        email: "student-without-group@example.test",
        first_name: "Ana",
        second_name: "María",
        last_name: "Pérez",
        second_last_name: "López",
        academic_year: "12°",
        group_name: null,
        is_active: true,
        created_at: "2026-12-15T12:00:00Z",
      }],
      roles: [{ user_id: OWNER, role: "owner", assigned_by: OWNER, created_at: "2026-01-01T00:00:00Z" }],
      proposals: [],
      options: [],
      votes: [],
      tallies: [],
      invites: [],
      audit: [],
    },
  });
  await seedSupabaseSession(page, { userId: OWNER, email: "owner-group-distribution@example.test" });
  await page.goto("#admin", { waitUntil: "domcontentloaded" });

  const unavailable = page.locator(".pps-donut-empty.is-unavailable");
  await expect(unavailable).toBeVisible({ timeout: 15000 });
  await expect(unavailable.locator("span")).toHaveText("1");
  await expect(unavailable.locator("small")).toHaveText("participante activo");
  await expect(unavailable.locator("p")).toHaveText("No hay datos de grupo suficientes para mostrar una distribución.");
  await expect(page.locator(".pps-donut")).toHaveCount(0);
  expect(mock.rpcCalls.some((call) => call.name === "admin_list_participants")).toBe(true);
  expect(mock.requests.every((request) => request.intercepted)).toBe(true);
});
