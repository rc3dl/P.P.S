import {test,expect} from "@playwright/test";
import fs from "node:fs";
import path from "node:path";
import {mockSupabase,seedSupabaseSession} from "./helpers/mock-supabase.js";

const OWNER="00000000-0000-4000-8000-000000000901";
const STUDENT="00000000-0000-4000-8000-000000000601";
const PARTICIPANT_ID="00000000-0000-4000-8000-000000000501";
const PROPOSAL_ID="00000000-0000-4000-8000-000000000701";
const OPTION_ID="00000000-0000-4000-8000-000000000711";
const VOTE_ID="00000000-0000-4000-8000-000000000721";
const CAPTURE_ROOT=path.resolve("test-results/visual-module-coverage");
fs.mkdirSync(CAPTURE_ROOT,{recursive:true});
const LONG_EMAIL="bartholomew.fitzgerald+promocion2027@northwind-industries-holdings.example.com";
const LONG_NAME="Aleksandra María José de los Ángeles del Carmen Wiśniewska-Kowalczyk Rodríguez Hernández de la Cruz";
const LONG_TITLE=("Propuesta de identidad · "+"Q3BoardDeckFINALrevisedv12approvedbylegal-").repeat(4).slice(0,140);
const LONG_DESCRIPTION=("Esta propuesta sintética describe el diseño, los materiales, los colores institucionales, los acabados y las opciones de participación de la promoción. ").repeat(20).slice(0,1200);
const LONG_REVIEW_NOTE=("Se solicita ajustar el detalle del diseño, conservar el contraste y justificar la elección con una explicación clara para la comunidad. ").repeat(12).slice(0,1000);
const LONG_OPTION=("Benachrichtigungseinstellungen-"+"Identidad-").repeat(5).slice(0,140);
const LONG_COMMENT=("Comentario de prueba: considero importante conservar la identidad de la promoción, explicar los materiales y comparar las opciones antes de aprobar la propuesta. ").repeat(12).slice(0,500);

const participants=[
 {id:PARTICIPANT_ID,user_id:STUDENT,email:LONG_EMAIL,first_name:"Aleksandra",second_name:"María José de los Ángeles del Carmen",last_name:"Wiśniewska-Kowalczyk",second_last_name:"Rodríguez Hernández de la Cruz",academic_year:"12°",group_name:"A",is_active:true,created_at:"2026-01-04T12:00:00Z"},
 {id:"00000000-0000-4000-8000-000000000502",user_id:null,email:"a@b.test",first_name:"J",second_name:null,last_name:"O'Brien-Ó Súilleabháin",second_last_name:null,academic_year:"12°",group_name:"Ñ",is_active:true,created_at:"2026-01-04T13:00:00Z"},
 {id:"00000000-0000-4000-8000-000000000503",user_id:null,email:"cjk@example.test",first_name:"王秀英",second_name:null,last_name:"李明",second_last_name:null,academic_year:"12°",group_name:"B",is_active:false,created_at:"2026-01-04T14:00:00Z"},
 {id:"00000000-0000-4000-8000-000000000504",user_id:null,email:"dana@example.test",first_name:"dana",second_name:null,last_name:"Ólafsson",second_last_name:null,academic_year:"12°",group_name:"C",is_active:true,created_at:"2026-01-04T15:00:00Z"}
];
const proposal={
 id:PROPOSAL_ID,title:LONG_TITLE,description:LONG_DESCRIPTION,category:"prenda",
 image_url:null,status:"changes_requested",starts_at:null,ends_at:null,
 results_published:false,review_note:LONG_REVIEW_NOTE,created_by:OWNER,
 created_at:"2026-01-04T12:00:00Z",updated_at:"2026-01-05T12:00:00Z"
};
const option={id:OPTION_ID,proposal_id:PROPOSAL_ID,label:LONG_OPTION,description:"",sort_order:0};
const studentProposal={...proposal,status:"open",review_note:null};
const vote={id:VOTE_ID,proposal_id:PROPOSAL_ID,option_id:OPTION_ID,user_id:STUDENT,status:"pending",comment:LONG_COMMENT,created_at:"2026-01-05T12:00:00Z"};
const fixtures={
 participants,proposals:[proposal],options:[option],votes:[vote],tallies:[],
 invites:[],audit:[]
};
const viewports=[
 {id:"mobile-360",name:"mobile-360",width:360,height:640},
 {id:"mobile-390",name:"mobile-390",width:390,height:844},
 {id:"mobile-430",name:"mobile-430",width:430,height:932},
 {id:"tablet-portrait-768",name:"tablet-portrait-768",width:768,height:1024},
 {id:"tablet-landscape-1024",name:"tablet-landscape-1024",width:1024,height:768},
 {id:"laptop-1366",name:"laptop-1366",width:1366,height:768},
 {id:"desktop-1440",name:"desktop-1440",width:1440,height:900},
 {id:"desktop-wide-1920",name:"desktop-wide-1920",width:1920,height:1080},
 {id:"mobile-narrow-320",name:"mobile-narrow-320",width:320,height:640}
];
async function noDocumentOverflow(page,label){
 const size=await page.evaluate(()=>({viewport:document.documentElement.clientWidth,document:document.documentElement.scrollWidth}));
 expect(size.document,label+" must not overflow the viewport: "+JSON.stringify(size)).toBeLessThanOrEqual(size.viewport+1);
}
async function settle(page){
 await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
}

test("Owner directory, proposal review and vote queue survive schema-bound worst-case content",async({page})=>{
 const mock=await mockSupabase(page,{role:"owner",userId:OWNER,fixtures});
 await seedSupabaseSession(page,{userId:OWNER,email:"owner@example.test"});
 await page.goto("#admin",{waitUntil:"domcontentloaded"});
 await expect(page.locator(".pps-welcome-loader")).toBeHidden({timeout:10000});
 await expect(page.getByRole("heading",{name:"Resumen general",level:1})).toBeVisible({timeout:20000});
 const nav=page.getByRole("navigation",{name:"Navegación administrativa"});

 await nav.getByRole("button",{name:"Participantes"}).click();
 await expect(page.getByRole("heading",{name:"Participantes",level:1})).toBeVisible();
 await page.getByLabel("Buscar participantes").fill("northwind-industries");
 await expect(page.locator(".pps-participants-table tbody tr")).toHaveCount(1);
 await expect(page.locator(".pps-person-cell strong")).toContainText(LONG_NAME);
 await expect(page.locator(".pps-person-cell small").first()).toHaveText(LONG_EMAIL);
 await page.evaluate(()=>document.fonts.ready);
 for(const viewport of viewports){
  await page.setViewportSize({width:viewport.width,height:viewport.height});
  await settle(page);
  await noDocumentOverflow(page,"participants-"+viewport.id);
  const measureSelectedFilter = async (label) => page.getByLabel(label).evaluate(node => {
   const styles = window.getComputedStyle(node);
   const context = document.createElement("canvas").getContext("2d");
   const selectedLabel = node.selectedOptions[0]?.textContent?.trim() || "";
   if (!context) return { width: 0, containerWidth: 0, selectedLabel, selectedLabelWidth: Infinity, availableTextWidth: 0 };
   context.font = `${styles.fontWeight} ${styles.fontSize} ${styles.fontFamily}`;
   const selectedLabelWidth = context.measureText(selectedLabel).width;
   const horizontalPadding = Number.parseFloat(styles.paddingLeft) + Number.parseFloat(styles.paddingRight);
   const nativeArrowAllowance = 24;
   return {
    width: node.getBoundingClientRect().width,
    containerWidth: node.closest(".pps-participant-directory-tools")?.clientWidth ?? 0,
    selectedLabel,
    selectedLabelWidth,
    availableTextWidth: node.clientWidth - horizontalPadding - nativeArrowAllowance
   };
  });
  const [gradeFilter, groupFilter, statusFilter] = await Promise.all([
   measureSelectedFilter("Filtrar participantes por grado"),
   measureSelectedFilter("Filtrar participantes por grupo"),
   measureSelectedFilter("Filtrar participantes por estado")
  ]);
  for (const filter of [gradeFilter, groupFilter, statusFilter]) {
   if (viewport.width <= 430) {
    expect(filter.width, "directory filter must fill its real mobile container at " + viewport.id).toBeGreaterThanOrEqual(filter.containerWidth - 1);
   } else {
    const expectedFilterWidth = viewport.width > 1200 && viewport.width <= 1440 ? 150 : viewport.width >= 1200 ? 130 : 120;
    expect(filter.width, "directory filter must retain its minimum control width at " + viewport.id).toBeGreaterThanOrEqual(expectedFilterWidth);
   }
   expect(
    filter.selectedLabelWidth,
    "selected filter label \"" + filter.selectedLabel + "\" must fit inside its control at " + viewport.id
   ).toBeLessThanOrEqual(filter.availableTextWidth);
  }
  const metrics=await page.locator(".pps-person-cell").evaluate(cell=>{
   const name=cell.querySelector("strong"),email=cell.querySelector("small");
   return {
    nameClient:name.clientWidth,nameScroll:name.scrollWidth,
    emailClient:email.clientWidth,emailScroll:email.scrollWidth,
    regionClient:cell.closest(".pps-participants-table-scroll").clientWidth,
    regionScroll:cell.closest(".pps-participants-table-scroll").scrollWidth
   };
  });
  expect(metrics.nameScroll,"participant name must wrap instead of clipping at "+viewport.id).toBeLessThanOrEqual(metrics.nameClient+1);
  expect(metrics.emailScroll,"long email must wrap instead of widening the document at "+viewport.id).toBeLessThanOrEqual(metrics.emailClient+1);
  expect(metrics.regionScroll).toBeGreaterThanOrEqual(metrics.regionClient);
  await page.screenshot({path:path.join(CAPTURE_ROOT,"break-ui-owner-participants-"+viewport.name+".png"),fullPage:true,animations:"disabled"});
 }

 await page.getByLabel("Buscar participantes").fill("");
 await nav.getByRole("button",{name:"Propuestas"}).click();
 await expect(page.getByRole("heading",{name:"Propuestas",level:1})).toBeVisible();
 await expect(page.locator(".pps-proposal-row-main h3")).toHaveText(LONG_TITLE);
 await expect(page.locator(".pps-proposal-review-note")).toContainText(LONG_REVIEW_NOTE);
 for(const viewport of viewports){
  await page.setViewportSize({width:viewport.width,height:viewport.height});
  await settle(page);
  await noDocumentOverflow(page,"proposals-"+viewport.id);
  const metrics=await page.locator(".pps-proposal-row-main").evaluate(node=>{
   const title=node.querySelector("h3"),paragraph=node.querySelector(":scope > p");
   return {
    titleClient:title.clientWidth,titleScroll:title.scrollWidth,
    descriptionClient:paragraph.clientWidth,descriptionScroll:paragraph.scrollWidth,
    note:node.querySelector(".pps-proposal-review-note")?.getBoundingClientRect().toJSON()||null
   };
  });
  expect(metrics.titleScroll,"140-character proposal title must wrap at "+viewport.id).toBeLessThanOrEqual(metrics.titleClient+1);
  expect(metrics.descriptionScroll,"1200-character proposal description must wrap at "+viewport.id).toBeLessThanOrEqual(metrics.descriptionClient+1);
  await page.screenshot({path:path.join(CAPTURE_ROOT,"break-ui-owner-proposals-"+viewport.name+".png"),fullPage:true,animations:"disabled"});
 }

 await nav.getByRole("button",{name:"Votaciones y resultados"}).click();
 await expect(page.getByRole("heading",{name:"Votaciones y resultados",level:1})).toBeVisible();
 await expect(page.locator(".pps-vote-comment")).toHaveText(LONG_COMMENT);
 for(const viewport of viewports){
  await page.setViewportSize({width:viewport.width,height:viewport.height});
  await settle(page);
  await noDocumentOverflow(page,"vote-review-"+viewport.id);
  const metrics=await page.locator(".pps-vote-comment").evaluate(node=>({client:node.clientWidth,scroll:node.scrollWidth,height:node.getBoundingClientRect().height}));
  expect(metrics.scroll,"1000-character vote comment must wrap at "+viewport.id).toBeLessThanOrEqual(metrics.client+1);
  expect(metrics.height).toBeGreaterThan(30);
  await page.screenshot({path:path.join(CAPTURE_ROOT,"break-ui-owner-vote-review-"+viewport.name+".png"),fullPage:true,animations:"disabled"});
 }
 expect(mock.requests.every(request=>request.intercepted)).toBe(true);
});

test("Student voting keeps schema-limit proposal titles and descriptions inside narrow viewports",async({page})=>{
 const studentFixtures={...fixtures,proposals:[studentProposal]};
 const mock=await mockSupabase(page,{role:"student",userId:STUDENT,fixtures:studentFixtures});
 await seedSupabaseSession(page,{userId:STUDENT,email:LONG_EMAIL});
 await page.goto("#votaciones/prenda",{waitUntil:"domcontentloaded"});
 await expect(page.locator(".pps-welcome-loader")).toBeHidden({timeout:10000});
 await expect(page.getByRole("heading",{name:LONG_TITLE})).toBeVisible({timeout:20000});
 await page.evaluate(()=>document.fonts.ready);
 for(const viewport of viewports){
  await page.setViewportSize({width:viewport.width,height:viewport.height});
  await settle(page);
  await noDocumentOverflow(page,"student-voting-"+viewport.id);
  const metrics=await page.locator(".public-proposal-card").evaluate(card=>{
   const title=card.querySelector("h2"),description=card.querySelector("p");
   return {
    titleClient:title?.clientWidth||0,titleScroll:title?.scrollWidth||0,
    descriptionClient:description?.clientWidth||0,descriptionScroll:description?.scrollWidth||0
   };
  });
  expect(metrics.titleScroll,"public proposal title must wrap at "+viewport.id).toBeLessThanOrEqual(metrics.titleClient+1);
  expect(metrics.descriptionScroll,"public proposal description must wrap at "+viewport.id).toBeLessThanOrEqual(metrics.descriptionClient+1);
  await page.screenshot({path:path.join(CAPTURE_ROOT,"break-ui-student-voting-"+viewport.name+".png"),fullPage:true,animations:"disabled"});
 }
 expect(mock.requests.every(request=>request.intercepted)).toBe(true);
});
