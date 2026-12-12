import {test,expect} from "@playwright/test";
import fs from "node:fs/promises";
import path from "node:path";
import {fileURLToPath} from "node:url";
const kgeRoot=path.resolve(path.dirname(fileURLToPath(import.meta.url)),"../..");
const demoPath=path.join(kgeRoot,"viewer/fixtures/demo.json");
const demo=JSON.parse(await fs.readFile(demoPath,"utf8"));
function largeGraph(count=1200){
 const nodes=[],edges=[];
 nodes.push({id:"large:project:fixture",type:"project",name:"Large Fixture",project:"large",dimension:"structural",provenance:{state:"observed",source:{path:"."}},metadata:{}});
 for(let i=0;i<count;i++){
  const id="large:component:component-"+i;
  nodes.push({id,type:"component",name:"component-"+i,description:"Synthetic component "+i,project:"large",path:"src/component-"+i+".js",dimension:i%4===0?"functional":"structural",provenance:{state:"observed",source:{path:"src/component-"+i+".js",lineStart:1}},metadata:{}});
  edges.push({id:"edge-"+i,from:i===0?"large:project:fixture":"large:component:component-"+(i-1),to:id,type:i===0?"contains":"depends_on",direction:"directed",state:"observed"});
 }
 return {schemaVersion:1,engineVersion:"0.1.0",project:"large",meta:{repository:"fixture/large",sha:"b".repeat(40),runId:2,runAttempt:1},digest:"large-fixture",nodes,edges};
}
async function useGraph(page,graph){
 await page.route("**/data/graph.json",route=>route.fulfill({status:200,contentType:"application/json",body:JSON.stringify(graph)}));
 await page.route("**/data/diff.json",route=>route.fulfill({status:200,contentType:"application/json",body:JSON.stringify({nodes:{added:["x"],removed:[],modified:[]},edges:{added:[],removed:[],modified:[]}})}));
 await page.route("**/data/impact.json",route=>route.fulfill({status:200,contentType:"application/json",body:JSON.stringify({affected:[{id:"x",node:{name:"Impacted module"},classification:"indirect",reason:"depends_on"}],mandatoryTests:[]})}));
}
test("small graph supports load, search, filter, selection, path, impact and diff",async({page})=>{
 await useGraph(page,demo);
 await page.goto("/");
 await expect(page.getByRole("heading",{name:"Graph Explorer"})).toBeVisible();
 await expect(page.locator(".metric-row > div:first-child strong")).toHaveText("14");
  await expect(page.locator(".metric-row > div:nth-child(2) strong")).toHaveText("12");
 await page.getByLabel("Buscar por nombre, ID o ruta").fill("loadData");
 await expect(page.locator(".node-row").filter({hasText:"loadData"})).toBeVisible();
 await page.locator(".node-row").filter({hasText:"loadData"}).click();
 await expect(page.getByText("demo:function:loadData")).toBeVisible();
 await page.getByLabel("Buscar por nombre, ID o ruta").fill("");
 await page.getByLabel("Dimensión").selectOption("functional");
 await expect(page.locator(".node-row").filter({hasText:"View dashboard"})).toBeVisible();
 await page.getByRole("tab",{name:"Ruta"}).click();
 await page.getByLabel("Destino").selectOption("demo:function:loadData");
 await page.getByRole("button",{name:"Calcular ruta más corta"}).click();
 await expect(page.getByText("App → loadData")).toBeVisible();
 await page.getByRole("tab",{name:"Impacto"}).click();
 await expect(page.getByText("Impacted module")).toBeVisible();
 await page.getByRole("tab",{name:"Diff \/ historial"}).click();
 await expect(page.getByText(/\+1/)).toBeVisible();
});
test("large graph remains searchable and keeps its textual alternative",async({page})=>{
 const graph=largeGraph(1200);await useGraph(page,graph);
 const errors=[];page.on("pageerror",e=>errors.push(e.message));
 await page.goto("/");
 await expect(page.locator(".metric-row > div:first-child strong")).toHaveText("1,201");
  await expect(page.locator(".metric-row > div:nth-child(2) strong")).toHaveText("1,200");
 await page.getByLabel("Buscar por nombre, ID o ruta").fill("component-1199");
 await expect(page.locator(".node-row").filter({hasText:"component-1199"})).toBeVisible();
 await page.locator(".node-row").filter({hasText:"component-1199"}).click();
 await expect(page.getByText("large:component:component-1199")).toBeVisible();
 expect(errors).toEqual([]);
});
test("keyboard focus, responsive layout and reduced motion are supported",async({page})=>{
 await useGraph(page,demo);
 await page.setViewportSize({width:390,height:844});
 await page.emulateMedia({reducedMotion:"reduce"});
 await page.goto("/");
 await expect(page.getByRole("heading",{name:"Graph Explorer"})).toBeVisible();
 await expect(page.locator("#graph-search")).toBeVisible();
 await page.keyboard.press("Tab");
 await expect(page.locator("#graph-search")).toBeFocused();
 const media=await page.locator("body").evaluate(el=>getComputedStyle(el).fontFamily);
 expect(media).toContain("system-ui");
 await expect(page.locator('.node-list[aria-label="Alternativa textual del grafo"]')).toBeVisible();
 const overflow=await page.evaluate(()=>document.documentElement.scrollWidth>document.documentElement.clientWidth);
 expect(overflow).toBe(false);
});
