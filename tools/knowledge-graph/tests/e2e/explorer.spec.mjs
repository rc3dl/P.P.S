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
async function useGraph(page,graph,{diff={nodes:{added:["x"],removed:[],modified:[]},edges:{added:[],removed:[],modified:[]}},impact=null}={}){
 await page.route("**/data/graph.json",route=>route.fulfill({status:200,contentType:"application/json",body:JSON.stringify(graph)}));
 await page.route("**/data/diff.json",route=>route.fulfill({status:diff===null?404:200,contentType:"application/json",body:JSON.stringify(diff||{})}));
 await page.route("**/data/impact.json",route=>route.fulfill({status:impact===null?404:200,contentType:"application/json",body:JSON.stringify(impact||{})}));
}
test("small graph supports full search, filtered list, route planning, selected-node impact and inspectable diff",async({page})=>{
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
 await page.getByLabel("Dimensión").selectOption("all");
 await page.getByLabel("Buscar por nombre, ID o ruta").fill("App");
 const appRow=page.getByRole("button",{name:"App component",exact:true});
 await appRow.click();
 await expect(appRow).toHaveAttribute("aria-current","true");
 await page.getByRole("tab",{name:"Ruta"}).click();
 await page.getByLabel("Destino").fill("loadData");
 await page.locator(".target-result").filter({hasText:"loadData"}).click();
 await page.getByRole("button",{name:"Calcular ruta más corta"}).click();
 await expect(page.getByText("Application module → App → loadData")).toBeVisible();
 await page.getByRole("tab",{name:"Impacto"}).click();
 await expect(page.locator(".impact-list").getByRole("button",{name:"loadData",exact:true})).toBeVisible();
 await page.getByRole("tab",{name:"Diff \/ historial"}).click();
 await expect(page.getByRole("heading",{name:"Nodos cambiados (1)"})).toBeVisible();
 await expect(page.locator(".diff-item.added").filter({hasText:"x"})).toBeVisible();
});
test("large graph has a complete paginated text alternative and searches beyond the canvas limit",async({page})=>{
 const graph=largeGraph(3000);await useGraph(page,graph,{diff:null,impact:null});
 const errors=[];page.on("pageerror",error=>errors.push(error.message));
 await page.goto("/");
 await expect(page.locator(".metric-row > div:first-child strong")).toHaveText("3,001");
 await expect(page.locator(".metric-row > div:nth-child(2) strong")).toHaveText("3,000");
 await expect(page.locator(".node-row")).toHaveCount(80);
 await expect(page.getByText("Mostrando 1–80 de 3,001")).toBeVisible();
 await page.getByRole("button",{name:"Siguiente"}).click();
 await expect(page.locator(".node-row")).toHaveCount(80);
 await expect(page.locator(".node-row").filter({hasText:"component-79"})).toBeVisible();
 await page.getByLabel("Buscar por nombre, ID o ruta").fill("component-2999");
 await expect(page.locator(".node-row").filter({hasText:"component-2999"})).toBeVisible();
 await page.locator(".node-row").filter({hasText:"component-2999"}).click();
 await expect(page.getByText("large:component:component-2999")).toBeVisible();
 await page.getByRole("tab",{name:"Ruta"}).click();
 await page.getByLabel("Destino").fill("component-2500");
 await expect(page.locator(".target-result").filter({hasText:"component-2500"})).toBeVisible();
 expect(errors).toEqual([]);
});
test("empty graph, missing diff and unavailable impact render safe empty states",async({page})=>{
 const empty={schemaVersion:1,engineVersion:"0.1.0",project:"empty",meta:{repository:"fixture/empty",sha:"c".repeat(40)},nodes:[],edges:[]};
 await useGraph(page,empty,{diff:null,impact:null});
 await page.goto("/");
 await expect(page.getByText("El grafo está vacío. No hay nodos para seleccionar.")).toBeVisible();
 await page.getByRole("tab",{name:"Impacto"}).click();
 await expect(page.getByText(/No hay un nodo seleccionado/)).toBeVisible();
 await page.getByRole("tab",{name:"Diff \/ historial"}).click();
 await expect(page.getByText("No existe un diff previo para este snapshot.")).toBeVisible();
});

test("duplicate node IDs and dangling relationships are reported and excluded",async({page})=>{
 const invalid={schemaVersion:1,engineVersion:"0.1.0",project:"invalid",meta:{repository:"fixture/invalid",sha:"d".repeat(40)},
  nodes:[
   {id:"invalid:project:one",type:"project",name:"Project",dimension:"structural",provenance:{state:"observed"},metadata:{}},
   {id:"invalid:project:one",type:"project",name:"Duplicate",dimension:"structural",provenance:{state:"observed"},metadata:{}}
  ],
  edges:[{id:"bad-edge",from:"invalid:project:one",to:"missing:node",type:"contains",direction:"directed",state:"observed"}]
 };
 await useGraph(page,invalid,{diff:null,impact:null});
 await page.goto("/");
 await expect(page.getByRole("alert")).toContainText("1 IDs de nodo duplicados");
 await expect(page.locator(".metric-row > div:first-child strong")).toHaveText("1");
 await expect(page.locator(".metric-row > div:nth-child(2) strong")).toHaveText("0");
});

test("tablist supports arrow navigation, selected state and associated tab panels",async({page})=>{
 await useGraph(page,demo);
 await page.goto("/");
 const nodeTab=page.getByRole("tab",{name:"Nodo"});
 await nodeTab.focus();
 await expect(nodeTab).toHaveAttribute("aria-selected","true");
 await page.keyboard.press("ArrowRight");
 await expect(page.getByRole("tab",{name:"Ruta"})).toBeFocused();
 await expect(page.getByRole("tabpanel")).toHaveAttribute("id","panel-path");
 await expect(page.getByRole("tab",{name:"Ruta"})).toHaveAttribute("aria-selected","true");
 await page.keyboard.press("End");
 await expect(page.getByRole("tab",{name:"Ejecución"})).toBeFocused();
 await expect(page.getByRole("tabpanel")).toHaveAttribute("id","panel-execution");
});

test("keyboard focus, SVG roving focus, responsive layout and reduced motion are supported",async({page})=>{
 await useGraph(page,demo);
 await page.setViewportSize({width:390,height:844});
 await page.emulateMedia({reducedMotion:"reduce"});
 await page.goto("/");
 await expect(page.getByRole("heading",{name:"Graph Explorer"})).toBeVisible();
 await expect(page.locator("#graph-search")).toBeVisible();
 await page.keyboard.press("Tab");
 await expect(page.locator("#graph-search")).toBeFocused();
 await page.keyboard.press("Tab");
 await expect(page.locator("#dimension-filter")).toBeFocused();
 await page.keyboard.press("Shift+Tab");
 await expect(page.locator("#graph-search")).toBeFocused();
 const svgNode=page.locator(".graph-node[tabindex='0']");
 await svgNode.focus();
 await expect(svgNode).toBeFocused();
 await page.keyboard.press("ArrowRight");
 await expect(page.locator(".graph-node[tabindex='0']")).toBeFocused();
 await page.keyboard.press("Enter");
 await expect(page.locator(".graph-node[tabindex='0']")).toHaveAttribute("aria-pressed","true");
 await page.keyboard.press("Space");
 const ring=await page.locator(".graph-node[tabindex='0'] circle").evaluate(element=>getComputedStyle(element).strokeWidth);
 expect(ring).toBe("4px");
 const media=await page.locator("body").evaluate(element=>getComputedStyle(element).fontFamily);
 expect(media).toContain("system-ui");
 await expect(page.locator('.node-list[aria-label="Alternativa textual del grafo"]')).toBeVisible();
 const overflow=await page.evaluate(()=>document.documentElement.scrollWidth>document.documentElement.clientWidth);
 expect(overflow).toBe(false);
});

test("Execution Engine tab builds and runs a read-only plan with traceable results",async({page})=>{
 await useGraph(page,demo,{diff:null,impact:null});
 await page.route("**/api/plan",async route=>{
  const body=route.request().postDataJSON();
  expect(body.steps).toHaveLength(1);
  expect(body.steps[0].tool).toBe("graph.node");
  expect(body.steps[0].input.id).toBe("demo:project:demo");
  await route.fulfill({status:200,contentType:"application/json",body:JSON.stringify({
   schemaVersion:1,engineVersion:"0.1.0",graphDigest:"fixture-digest",planId:"a".repeat(64),
   steps:[{id:"inspect-selected-node",tool:"graph.node",mode:"read-only",description:"Inspect node",status:"ready",support:{nodeIds:["demo:project:demo"],edgeIds:[],sourcePaths:["."],epistemicLevel:"observed"},blockedReasons:[]}]
  })});
 });
 await page.route("**/api/execute",async route=>{
  const body=route.request().postDataJSON();expect(body.plan.planId).toBe("a".repeat(64));
  await route.fulfill({status:200,contentType:"application/json",body:JSON.stringify({
   policy:"read-only-queries-only",summary:{total:1,completed:1,blocked:0,skipped:0,failed:0,ok:true},
   results:[{id:"inspect-selected-node",tool:"graph.node",status:"completed",resultSha256:"b".repeat(64),result:{node:{id:"demo:project:demo",name:"Demo Project"},connections:[]}}]
  })});
 });
 await page.goto("/");
 await page.getByRole("tab",{name:"Ejecución"}).click();
 await page.getByRole("button",{name:"Usar nodo seleccionado"}).click();
 await expect(page.getByLabel("Pasos JSON (máximo 100)")).toHaveValue(/demo:project:demo/);
 await page.getByRole("button",{name:"Validar y generar plan"}).click();
 await expect(page.getByText("Plan validado · 1 pasos")).toBeVisible();
 await page.getByRole("button",{name:"Ejecutar plan"}).click();
 await expect(page.getByText("Completado")).toBeVisible();
 await expect(page.getByText("b".repeat(64))).toBeVisible();
});
