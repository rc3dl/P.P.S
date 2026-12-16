import {test,expect} from "@playwright/test";
import {mkdirSync,readFileSync} from "node:fs";
import postcss from "postcss";
import {join} from "node:path";
import {mockSupabase,seedSupabaseSession} from "./helpers/mock-supabase.js";

const ROOT="test-results/visual-module-coverage";
const BASE_URL=process.env.PPS_PREVIEW_URL||"http://127.0.0.1:4173/P.P.S/";
mkdirSync(ROOT,{recursive:true});
const VISUAL_REGISTRY=JSON.parse(readFileSync(new URL("../../.github/quality/visual-surface-registry.json",import.meta.url),"utf8"));
const VIEWPORTS=[...VISUAL_REGISTRY.reference_viewports,...VISUAL_REGISTRY.stress_viewports];
const OWNER="00000000-0000-4000-8000-000000000901";
const ADMIN="00000000-0000-4000-8000-000000000902";
const COOWNER="00000000-0000-4000-8000-000000000903";
const STUDENT="00000000-0000-4000-8000-000000000601";
const PARTICIPANT={
  id:"00000000-0000-4000-8000-000000000501",user_id:STUDENT,
  email:"estudiante-visual@example.test",first_name:"Ana",second_name:"María",
  last_name:"Pérez",second_last_name:"López",academic_year:"12°",
  group_name:"12° A",is_active:true,created_at:"2026-01-04T12:00:00Z"
};
const OPEN={
  id:"00000000-0000-4000-8000-000000000701",
  title:"Propuesta visual · uniforme de promoción",
  description:"Una propuesta sintética para recorrer el módulo de votación.",
  category:"prenda",image_url:null,status:"open",starts_at:null,ends_at:null,
  results_published:false,created_by:OWNER,created_at:"2026-01-04T12:00:00Z",
  updated_at:"2026-01-04T12:00:00Z"
};
const OPEN_NAME={
  id:"00000000-0000-4000-8000-000000000704",title:"Nombre para la promoción",
  description:"Propuesta sintética para la categoría de identidad.",category:"nombre",
  image_url:null,status:"open",starts_at:null,ends_at:null,results_published:false,
  created_by:OWNER,created_at:"2026-01-04T13:00:00Z",updated_at:"2026-01-04T13:00:00Z"
};
const OPEN_FREE={
  id:"00000000-0000-4000-8000-000000000705",title:"Idea abierta de la comunidad",
  description:"Propuesta sintética para ideas libres.",category:"libre",
  image_url:null,status:"open",starts_at:null,ends_at:null,results_published:false,
  created_by:OWNER,created_at:"2026-01-04T14:00:00Z",updated_at:"2026-01-04T14:00:00Z"
};
const PUBLISHED_NAME={
  id:"00000000-0000-4000-8000-000000000706",title:"Nombre publicado de promoción",
  description:"Resultado sintético para la categoría de identidad.",category:"nombre",
  image_url:null,status:"closed",starts_at:null,ends_at:null,results_published:true,
  created_by:OWNER,created_at:"2026-01-02T13:00:00Z",updated_at:"2026-01-05T13:00:00Z"
};
const PUBLISHED_PRENDA={
  id:"00000000-0000-4000-8000-000000000707",title:"Prenda oficial publicada",
  description:"Resultado sintético para la categoría de vestuario.",category:"prenda",
  image_url:null,status:"closed",starts_at:null,ends_at:null,results_published:true,
  created_by:OWNER,created_at:"2026-01-02T14:00:00Z",updated_at:"2026-01-05T14:00:00Z"
};
const DRAFT={
  id:"00000000-0000-4000-8000-000000000702",
  title:"Propuesta en borrador · identidad",
  description:"Contenido sintético de revisión.",
  category:"nombre",image_url:null,status:"draft",starts_at:null,ends_at:null,
  results_published:false,created_by:OWNER,created_at:"2026-01-03T12:00:00Z",
  updated_at:"2026-01-03T12:00:00Z"
};
const CLOSED={
  id:"00000000-0000-4000-8000-000000000703",
  title:"Propuesta cerrada · ideas libres",
  description:"Resultados sintéticos para auditoría visual.",
  category:"libre",image_url:null,status:"closed",starts_at:null,ends_at:null,
  results_published:true,created_by:OWNER,created_at:"2026-01-02T12:00:00Z",
  updated_at:"2026-01-05T12:00:00Z"
};
const FIXTURES={
  participants:[PARTICIPANT],
  proposals:[OPEN,OPEN_NAME,OPEN_FREE,DRAFT,CLOSED,PUBLISHED_NAME,PUBLISHED_PRENDA],
  options:[
    {id:"00000000-0000-4000-8000-000000000711",proposal_id:OPEN.id,label:"Diseño azul y dorado",description:"",sort_order:0},
    {id:"00000000-0000-4000-8000-000000000714",proposal_id:OPEN_NAME.id,label:"Nombre para representar la promoción",description:"",sort_order:0},
    {id:"00000000-0000-4000-8000-000000000715",proposal_id:OPEN_FREE.id,label:"Idea de convivencia",description:"",sort_order:0},
    {id:"00000000-0000-4000-8000-000000000712",proposal_id:DRAFT.id,label:"Nombre de promoción",description:"",sort_order:0},
    {id:"00000000-0000-4000-8000-000000000716",proposal_id:PUBLISHED_NAME.id,label:"Nombre publicado",description:"",sort_order:0},
    {id:"00000000-0000-4000-8000-000000000717",proposal_id:PUBLISHED_PRENDA.id,label:"Prenda publicada",description:"",sort_order:0},
    {id:"00000000-0000-4000-8000-000000000713",proposal_id:CLOSED.id,label:"Idea comunitaria",description:"",sort_order:0},
  ],
  votes:[
    {id:"00000000-0000-4000-8000-000000000721",proposal_id:OPEN.id,option_id:"00000000-0000-4000-8000-000000000711",user_id:STUDENT,status:"pending",comment:"Comentario sintético",created_at:"2026-01-05T12:00:00Z"},
    {id:"00000000-0000-4000-8000-000000000722",proposal_id:CLOSED.id,option_id:"00000000-0000-4000-8000-000000000713",user_id:STUDENT,status:"approved",comment:null,created_at:"2026-01-04T12:00:00Z",reviewed_at:"2026-01-05T12:00:00Z"},
  ],
  tallies:[
    {proposal_id:CLOSED.id,option_id:"00000000-0000-4000-8000-000000000713",vote_count:8},
    {proposal_id:PUBLISHED_NAME.id,option_id:"00000000-0000-4000-8000-000000000716",vote_count:5},
    {proposal_id:PUBLISHED_PRENDA.id,option_id:"00000000-0000-4000-8000-000000000717",vote_count:12},
  ],
  invites:[{id:"00000000-0000-4000-8000-000000000731",email:"nuevo-admin@example.test",role:"admin",claimed_by:null,claimed_at:null,created_at:"2026-01-05T12:00:00Z"}],
  audit:[{id:"00000000-0000-4000-8000-000000000741",action:"UPDATE",table_name:"participants",record_id:PARTICIPANT.id,record_data:{group_name:"12° A"},actor_id:OWNER,created_at:"2026-01-05T12:00:00Z"}],
};

async function settle(page){
  await page.waitForLoadState("networkidle");
  await page.evaluate(async()=>{
    await document.fonts?.ready;
    await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
  });
  await page.locator(".pps-welcome-loader.is-hidden").waitFor({state:"attached",timeout:3500}).catch(()=>{});
}

async function assertAdminTabletLayout(page, viewport) {
  if (viewport.width < 761 || viewport.width > 900) return;
  const layout = await page.locator(".pps-admin-shell").evaluate(shell => {
    const sidebar = shell.querySelector(".pps-admin-sidebar").getBoundingClientRect();
    const main = shell.querySelector(".pps-admin-main").getBoundingClientRect();
    const nav = shell.querySelector(".pps-admin-nav");
    const navStyle = getComputedStyle(nav);
    return {
      display: getComputedStyle(shell).display,
      sidebarWidth: sidebar.width,
      sidebarBottom: sidebar.bottom,
      mainTop: main.top,
      mainLeft: main.left,
      navDisplay: navStyle.display,
      navColumns: navStyle.display === "grid" ? navStyle.gridTemplateColumns.split(" ").length : 0,
      viewportWidth: window.innerWidth,
      documentWidth: document.documentElement.scrollWidth,
    };
  });
  expect(layout.display, "Tablet admin shell must use stacked top navigation").toBe("block");
  expect(Math.abs(layout.sidebarWidth - layout.viewportWidth), "Tablet navigation must span the available width").toBeLessThanOrEqual(1);
  expect(layout.mainTop, "Content must begin below the full-width navigation").toBeGreaterThanOrEqual(layout.sidebarBottom - 1);
  expect(layout.mainLeft, "Content must align with the left page edge").toBeLessThanOrEqual(1);
  expect(layout.navDisplay).toBe("grid");
  expect(layout.navColumns, "Tablet navigation must expose three columns").toBe(3);
  expect(layout.documentWidth, "Tablet administration must not overflow horizontally").toBeLessThanOrEqual(layout.viewportWidth + 1);
}
async function capture(page,name,viewport){
  const metrics=await page.evaluate(()=>({
    viewport:document.documentElement.clientWidth,
    document:document.documentElement.scrollWidth,
    body:document.body.scrollWidth,
  }));
  expect(metrics.document,name+" has no document-level horizontal overflow: "+JSON.stringify(metrics))
    .toBeLessThanOrEqual(metrics.viewport+1);
  await page.screenshot({
    path:join(ROOT,name+"-"+viewport.name+".png"),
    fullPage:true,
    animations:"disabled"
  });
}

async function loadAtViewport(page,viewport,initialHash,firstViewport){
  await page.setViewportSize({width:viewport.width,height:viewport.height});
  if(firstViewport){
    await page.goto(BASE_URL+initialHash,{waitUntil:"domcontentloaded"});
    return;
  }
  await page.evaluate(targetHash=>{
    const url=new URL(window.location.href);
    url.hash=targetHash;
    window.history.replaceState(window.history.state,"",url);
  },initialHash);
  await page.reload({waitUntil:"domcontentloaded"});
}

test.describe("P.P.S complete role-module visual coverage",()=>{
  test.setTimeout(600000);
  test.describe.configure({mode:"parallel"});

  test("Guest home and student access at eight reference viewports plus the separate 320px stress viewport",async({browser})=>{
    const page=await browser.newPage({viewport:{width:VIEWPORTS[0].width,height:VIEWPORTS[0].height}});
    const errors=[];page.on("pageerror",error=>errors.push(error.message));
    const mock=await mockSupabase(page,{});
    for(const [viewportIndex,viewport] of VIEWPORTS.entries()){
      const errorsAtStart=errors.length;
      const requestsAtStart=mock.requests.length;
      await loadAtViewport(page,viewport,"#inicio",viewportIndex===0);
      await expect(page.locator(".canyon-hero")).toBeVisible({timeout:15000});
      await expect(page.locator(".canyon-pitch h1")).toContainText("Votaciones");
      await expect(page.locator(".canyon-auth-card")).toBeVisible();
      await expect(page.getByRole("heading",{name:/Accede para participar/})).toBeVisible();
      await expect(page.getByLabel("Correo electrónico")).toBeVisible();
      if(viewport.width<=600){
        const fontSize=await page.getByLabel("Correo electrónico").evaluate(node=>parseFloat(getComputedStyle(node).fontSize));
        expect(fontSize,"public student email field must be at least 16px at "+viewport.width+"px").toBeGreaterThanOrEqual(16);
      }
      await settle(page);
      await capture(page,"home-guest-student-access",viewport);
      await page.goto(BASE_URL+"#votaciones",{waitUntil:"domcontentloaded"});
      await expect(page.locator(".pps-public-page-hero").first()).toBeVisible({timeout:15000});
      await expect(page.getByRole("heading",{name:/Votaciones/}).first()).toBeVisible();
      await settle(page);
      await capture(page,"guest-voting",viewport);
      await page.goto(BASE_URL+"#resultados",{waitUntil:"domcontentloaded"});
      await expect(page.locator(".pps-public-page-hero").first()).toBeVisible({timeout:15000});
      await expect(page.getByRole("heading",{name:/Resultados publicados/}).first()).toBeVisible();
      await settle(page);
      await capture(page,"guest-results",viewport);
      await page.goto(BASE_URL+"#admin",{waitUntil:"domcontentloaded"});
      await expect(page.locator(".admin-gateway")).toBeVisible({timeout:15000});
      await expect(page.getByRole("heading",{name:/Acceso administrativo/})).toBeVisible();
      if(viewport.width<=600){
        const adminEmail=page.locator("#gateway-email");
        const fontSize=await adminEmail.evaluate(node=>parseFloat(getComputedStyle(node).fontSize));
        expect(fontSize,"admin email field must be at least 16px at "+viewport.width+"px").toBeGreaterThanOrEqual(16);
      }
      await capture(page,"guest-admin-gateway",viewport);
      expect(errors.slice(errorsAtStart),"guest route browser errors at "+viewport.name).toEqual([]);
      expect(mock.requests.slice(requestsAtStart).every(request=>request.intercepted)).toBe(true);
    }
    await page.close();
  });


  test("Owner: all six administrative modules at eight reference viewports plus the separate 320px stress viewport",async({browser})=>{
    const modules=[
      {id:"overview",label:"Resumen",title:"Estado general y actividad",heading:"Resumen general"},
      {id:"participants",label:"Participantes",title:"Directorio y operaciones escolares",heading:"Participantes"},
      {id:"proposals",label:"Propuestas",title:"Ideas y ciclo de votación",heading:"Propuestas"},
      {id:"results",label:"Votaciones y resultados",title:"Recuento, revisión y exportaciones",heading:"Votaciones y resultados"},
      {id:"team",label:"Administradores",title:"Invitaciones y roles del equipo",heading:"Administradores"},
      {id:"audit",label:"Actividad",title:"Historial y exportación de cambios",heading:"Registro de actividad"},
    ];
    for(const viewport of VIEWPORTS){
      const page=await browser.newPage({viewport:{width:viewport.width,height:viewport.height}});
      const errors=[];page.on("pageerror",error=>errors.push(error.message));
      const mock=await mockSupabase(page,{role:"owner",userId:OWNER,fixtures:{
        ...FIXTURES,
        roles:[
          {user_id:OWNER,role:"owner",email:"owner-visual@example.test",assigned_by:OWNER,created_at:"2026-01-01T00:00:00Z"},
          {user_id:ADMIN,role:"admin",email:"admin-visual@example.test",assigned_by:OWNER,created_at:"2026-01-01T00:00:00Z"},
          {user_id:COOWNER,role:"coowner",email:"coowner-visual@example.test",assigned_by:OWNER,created_at:"2026-01-01T00:00:00Z"}
        ]
      }});
      await seedSupabaseSession(page,{userId:OWNER,email:"owner-visual@example.test"});
      await page.goto(BASE_URL+"#admin",{waitUntil:"domcontentloaded"});
      await expect(page.locator(".pps-admin-shell")).toBeVisible();
      await expect(page.getByRole("heading",{name:"Resumen general",level:1})).toBeVisible({timeout:15000});
      await settle(page);
      await assertAdminTabletLayout(page,viewport);
      const nav=page.locator('nav[aria-label="Navegación administrativa"]:visible');
      await expect(nav).toBeVisible();
      for(const module of modules){
        if(module.id!=="overview"){
          await nav.locator('button[title="'+module.title+'"]').click();
          await expect(page.getByRole("heading",{name:module.heading,level:1})).toBeVisible();
          await settle(page);
        }
        await capture(page,"admin-"+module.id,viewport);
      }
      expect(errors,"owner module browser errors at "+viewport.name).toEqual([]);
      expect(mock.requests.every(request=>request.intercepted)).toBe(true);
      await page.close();
    }
  });

  test("Admin: every permitted administrative module at eight reference viewports plus the separate 320px stress viewport",async({browser})=>{
    const modules=[
      {id:"overview",title:"Estado general y actividad",heading:"Resumen general"},
      {id:"participants",title:"Directorio y operaciones escolares",heading:"Participantes"},
      {id:"proposals",title:"Ideas y ciclo de votación",heading:"Propuestas"},
    ];
    const page=await browser.newPage({viewport:{width:VIEWPORTS[0].width,height:VIEWPORTS[0].height}});
    const errors=[];page.on("pageerror",error=>errors.push(error.message));
    const mock=await mockSupabase(page,{role:"admin",userId:ADMIN,fixtures:FIXTURES});
    await seedSupabaseSession(page,{userId:ADMIN,email:"admin-visual@example.test"});
    for(const [viewportIndex,viewport] of VIEWPORTS.entries()){
      const errorsAtStart=errors.length;
      const requestsAtStart=mock.requests.length;
      await loadAtViewport(page,viewport,"#admin",viewportIndex===0);
      await expect(page.locator(".pps-admin-shell")).toBeVisible();
      await expect(page.getByRole("heading",{name:"Resumen general",level:1})).toBeVisible({timeout:15000});
      await settle(page);
      await assertAdminTabletLayout(page,viewport);
      const nav=page.locator('nav[aria-label="Navegación administrativa"]:visible');
      await expect(nav).toBeVisible();
      await expect(nav.locator('button[title="Invitaciones y roles del equipo"]')).toHaveCount(0);
      await expect(nav.locator('button[title="Recuento, revisión y exportaciones"]')).toHaveCount(0);
      await expect(nav.locator('button[title="Historial y exportación de cambios"]')).toHaveCount(0);
      for(const module of modules){
        if(module.id!=="overview"){
          await nav.locator('button[title="'+module.title+'"]').click();
          await expect(page.getByRole("heading",{name:module.heading,level:1})).toBeVisible();
          await settle(page);
        }
        await capture(page,"admin-role-"+module.id,viewport);
      }
      expect(errors.slice(errorsAtStart),"admin module browser errors at "+viewport.name).toEqual([]);
      expect(mock.requests.slice(requestsAtStart).every(request=>request.intercepted)).toBe(true);
    }
    await page.close();
  });

  test("Co-owner: every permitted module at eight reference viewports plus the separate 320px stress viewport",async({browser})=>{
    const modules=[
      {id:"overview",title:"Estado general y actividad",heading:"Resumen general"},
      {id:"participants",title:"Directorio y operaciones escolares",heading:"Participantes"},
      {id:"proposals",title:"Ideas y ciclo de votación",heading:"Propuestas"},
      {id:"team",title:"Invitaciones y roles del equipo",heading:"Administradores"},
    ];
    const page=await browser.newPage({viewport:{width:VIEWPORTS[0].width,height:VIEWPORTS[0].height}});
    const errors=[];page.on("pageerror",error=>errors.push(error.message));
    const mock=await mockSupabase(page,{role:"coowner",userId:COOWNER,fixtures:FIXTURES});
    await seedSupabaseSession(page,{userId:COOWNER,email:"coowner-visual@example.test"});
    await page.addInitScript((userId)=>localStorage.setItem("pps-coowner-tutorial-v1:"+userId,"dismissed"),COOWNER);
    for(const [viewportIndex,viewport] of VIEWPORTS.entries()){
      const errorsAtStart=errors.length;
      const requestsAtStart=mock.requests.length;
      await loadAtViewport(page,viewport,"#admin",viewportIndex===0);
      await expect(page.locator(".pps-admin-shell")).toBeVisible();
      await expect(page.getByRole("heading",{name:"Resumen general",level:1})).toBeVisible({timeout:15000});
      await settle(page);
      await assertAdminTabletLayout(page,viewport);
      const nav=page.locator('nav[aria-label="Navegación administrativa"]:visible');
      await expect(nav).toBeVisible();
      await expect(nav.locator('button[title="Recuento, revisión y exportaciones"]')).toHaveCount(0);
      await expect(nav.locator('button[title="Historial y exportación de cambios"]')).toHaveCount(0);
      for(const module of modules){
        if(module.id!=="overview"){
          await nav.locator('button[title="'+module.title+'"]').click();
          await expect(page.getByRole("heading",{name:module.heading,level:1})).toBeVisible();
          await settle(page);
        }
        await capture(page,"admin-role-coowner-"+module.id,viewport);
      }
      expect(errors.slice(errorsAtStart),"coowner module browser errors at "+viewport.name).toEqual([]);
      expect(mock.requests.slice(requestsAtStart).every(request=>request.intercepted)).toBe(true);
    }
    await page.close();
  });

  test("Student: profile, profile editor, voting and published results at eight reference viewports plus the separate 320px stress viewport",async({browser})=>{
    const page=await browser.newPage({viewport:{width:VIEWPORTS[0].width,height:VIEWPORTS[0].height}});
    const errors=[];page.on("pageerror",error=>errors.push(error.message));
    const mock=await mockSupabase(page,{role:"student",userId:STUDENT,fixtures:FIXTURES});
    await seedSupabaseSession(page,{userId:STUDENT,email:PARTICIPANT.email});
    for(const [viewportIndex,viewport] of VIEWPORTS.entries()){
      const errorsAtStart=errors.length;
      const requestsAtStart=mock.requests.length;
      await loadAtViewport(page,viewport,"#inicio",viewportIndex===0);

      await expect(page.locator(".canyon-auth-card")).toBeVisible({timeout:15000});
      await expect(page.getByRole("button",{name:"Editar mi perfil"})).toBeVisible();
      const profileActions=page.locator(".student-profile-actions");
      await expect(profileActions).toBeVisible();
      await expect(profileActions.getByRole("button")).toHaveCount(2);
      const actionSpacing=await profileActions.evaluate((element)=>{
        const [first,second]=[...element.querySelectorAll("button")].map(button=>button.getBoundingClientRect());
        return {columnGap:parseFloat(getComputedStyle(element).columnGap),separation:second.left-first.right};
      });
      expect(actionSpacing.columnGap).toBeGreaterThanOrEqual(12);
      expect(actionSpacing.separation).toBeGreaterThanOrEqual(12);
      await settle(page);
      await capture(page,"student-profile",viewport);
      await page.getByRole("button",{name:"Editar mi perfil"}).click();
      await expect(page.locator(".student-profile-editor")).toBeVisible();
      if(viewport.width<=600){
        const sizes=await page.locator(".student-profile-editor").locator("input, textarea, select").evaluateAll(nodes=>
          nodes.filter(node=>node.getClientRects().length).map(node=>parseFloat(getComputedStyle(node).fontSize))
        );
        expect(sizes.length,"profile editor exposes editable controls at "+viewport.width+"px").toBeGreaterThan(0);
        expect(sizes.every(size=>size>=16),"profile editor fields must be at least 16px at "+viewport.width+"px: "+JSON.stringify(sizes)).toBe(true);
      }
      await settle(page);
      await capture(page,"student-profile-editor",viewport);

      await page.goto(BASE_URL+"#votaciones",{waitUntil:"domcontentloaded"});
      await expect(page.locator(".public-proposal-card").filter({hasText:OPEN.title})).toBeVisible({timeout:15000});
      await settle(page);
      const votingNav=page.getByRole("navigation",{name:"Saltar a una categoría"});
      for(const category of [
        {id:"prenda",label:"Prendas"},
        {id:"nombre",label:"Nombres"},
        {id:"libre",label:"Ideas libres"},
      ]){
        await votingNav.getByRole("button",{name:new RegExp(category.label)}).click();
        await expect(page.locator("#category-"+category.id)).toBeVisible();
        await expect(page.locator(".public-category-section")).toHaveCount(1);
        await expect(page).toHaveURL(new RegExp("#votaciones/"+category.id+"$"));
        await settle(page);
        await capture(page,"student-voting-"+category.id,viewport);
      }

      await page.goto(BASE_URL+"#resultados",{waitUntil:"domcontentloaded"});
      await expect(page.locator(".public-results-page")).toBeVisible({timeout:15000});
      const categoryNav=page.getByRole("navigation",{name:"Saltar a una categoría"});
      for(const category of [
        {id:"prenda",label:"Prendas"},
        {id:"nombre",label:"Nombres"},
        {id:"libre",label:"Ideas libres"},
      ]){
        await categoryNav.getByRole("button",{name:new RegExp(category.label)}).click();
        await expect(page.locator("#results-category-"+category.id)).toBeVisible();
        await expect(page.locator(".pps-results-active-category")).toHaveCount(1);
        await expect(page).toHaveURL(new RegExp("#resultados/"+category.id+"$"));
        await expect(page.getByRole("heading",{name:category.label,exact:true})).toBeVisible();
        await settle(page);
        await capture(page,"student-published-results-"+category.id,viewport);
      }
      await page.goto(BASE_URL+"#admin",{waitUntil:"domcontentloaded"});
      await expect(page.locator(".admin-gateway")).toBeVisible({timeout:15000});
      await expect(page.getByRole("heading",{name:/Cuenta sin permisos/})).toBeVisible();
      await capture(page,"student-admin-gateway",viewport);
      expect(errors.slice(errorsAtStart),"student module browser errors at "+viewport.name).toEqual([]);
      expect(mock.requests.slice(requestsAtStart).every(request=>request.intercepted)).toBe(true);
    }
    await page.close();
  });

  test("Mobile Native gates hover to fine pointers and declares touch/safe-area behavior",async({browser})=>{
    const globalCss=readFileSync(new URL("../../src/styles.css",import.meta.url),"utf8");
    const adminCss=readFileSync(new URL("../../src/admin/AdminDashboard.css",import.meta.url),"utf8");
    const unguarded=[];
    const hoverRuleCounts={};
    const scan=(nodes,source,capability={fine:false,coarse:false})=>{
      for(const node of nodes){
        if(node.type==="atrule"){
          const fine=node.name==="media"&&/hover\s*:\s*hover/i.test(node.params)&&/pointer\s*:\s*fine/i.test(node.params);
          const coarse=node.name==="media"&&(/hover\s*:\s*none/i.test(node.params)||/pointer\s*:\s*coarse/i.test(node.params));
          if(node.nodes)scan(node.nodes,source,{fine:capability.fine||fine,coarse:capability.coarse||coarse});
        }else if(node.type==="rule"&&/:hover\b/i.test(node.selector)){
          hoverRuleCounts[source]=(hoverRuleCounts[source]||0)+1;
          if(!capability.fine&&!capability.coarse)unguarded.push(source+": "+node.selector);
          if(node.nodes)scan(node.nodes,source,capability);
        }
      }
    };
    scan(postcss.parse(globalCss).nodes,"src/styles.css");
    scan(postcss.parse(adminCss).nodes,"src/admin/AdminDashboard.css");
    expect(hoverRuleCounts["src/styles.css"]).toBeGreaterThan(0);
    expect(hoverRuleCounts["src/admin/AdminDashboard.css"]).toBeGreaterThan(20);
    expect(unguarded,"all application hover-only declarations must be scoped to fine pointers or an explicit touch reset").toEqual([]);

    const html=readFileSync(new URL("../../index.html",import.meta.url),"utf8");
    const viewport=html.match(/<meta\s+name=["']viewport["']\s+content=["']([^"']+)["']/i)?.[1]||"";
    expect(viewport).toContain("viewport-fit=cover");
    expect(viewport).toContain("interactive-widget=resizes-content");
    expect(globalCss).toContain("touch-action: manipulation");
    expect(globalCss).toContain("env(safe-area-inset-top");

    const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
    const mock=await mockSupabase(page,{});
    await page.goto(BASE_URL+"#inicio",{waitUntil:"domcontentloaded"});
    const capabilities=await page.evaluate(()=>({
      hover:matchMedia("(hover: hover)").matches,
      finePointer:matchMedia("(pointer: fine)").matches,
      coarsePointer:matchMedia("(pointer: coarse)").matches
    }));
    expect(capabilities.finePointer).toBe(false);
    expect(capabilities.coarsePointer).toBe(true);
    expect(capabilities.hover).toBe(false);
    const touchTextControls=await page.locator('#root input:not([type="checkbox"]):not([type="radio"]):not([type="range"]), #root textarea, #root select').evaluateAll(nodes=>nodes.map(node=>getComputedStyle(node).fontSize));
    expect(touchTextControls.length).toBeGreaterThan(0);
    expect(touchTextControls.every(size=>size==="16px"),"touch text controls should not trigger iOS focus zoom").toBe(true);
    const studentAccessCopy=page.locator(".canyon-card-description").first();
    expect(await studentAccessCopy.evaluate(element=>element.textContent)).toContain("tu\u00A0correo.");

    await page.goto(BASE_URL+"#admin",{waitUntil:"domcontentloaded"});
    const adminEmailInput=page.locator(".admin-gateway-auth input[type=email]").first();
    await expect(adminEmailInput).toBeVisible({timeout:10000});
    expect(await adminEmailInput.evaluate(node=>getComputedStyle(node).fontSize)).toBe("16px");

    const ownerPage=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
    const ownerMock=await mockSupabase(ownerPage,{role:"owner",userId:OWNER});
    await seedSupabaseSession(ownerPage,{userId:OWNER,email:"owner-mobile-hover@example.test"});
    await ownerPage.goto(BASE_URL+"#admin",{waitUntil:"domcontentloaded"});
    await expect(ownerPage.locator(".pps-admin-shell")).toBeVisible({timeout:15000});
    await expect(ownerPage.locator(".pps-admin-monogram")).toHaveText("P");
    await expect(ownerPage.locator(".pps-admin-monogram span")).toHaveCount(0);
    const proposalsNav=ownerPage.locator(".pps-admin-nav button").filter({hasText:"Propuestas"}).first();
    await proposalsNav.click();
    await expect(ownerPage.locator(".pps-page-heading h1")).toHaveText("Propuestas");
    const adminModule=ownerPage.locator(".pps-admin-module-view > *").first();
    await expect(adminModule).toBeVisible();
    expect(await adminModule.evaluate(node=>getComputedStyle(node).animationName)).toBe("pps-category-arrive");
    const unselectedNav=ownerPage.locator(".pps-admin-nav button").filter({hasText:"Participantes"}).first();
    const beforeHover=await unselectedNav.evaluate(node=>{
      const style=getComputedStyle(node);
      return {background:style.backgroundColor,color:style.color,transform:style.transform};
    });
    await unselectedNav.hover();
    const afterHover=await unselectedNav.evaluate(node=>{
      const style=getComputedStyle(node);
      return {background:style.backgroundColor,color:style.color,transform:style.transform};
    });
    expect(afterHover,"admin navigation must not acquire a sticky hover appearance on touch").toEqual(beforeHover);
    expect(mock.requests.every(request=>request.intercepted)).toBe(true);
    expect(ownerMock.requests.every(request=>request.intercepted)).toBe(true);
    await ownerPage.close();
    await page.close();
  });

  test("Reduced motion uses instant programmatic scrolling",async({browser})=>{
    const page=await browser.newPage({viewport:{width:390,height:844}});
    await page.emulateMedia({reducedMotion:"reduce"});
    await page.addInitScript(()=>{
      window.__ppsScrollBehaviors=[];
      const originalScrollTo=window.scrollTo.bind(window);
      window.scrollTo=(...args)=>{
        const options=args[0];
        window.__ppsScrollBehaviors.push(options&&typeof options==="object"?(options.behavior||"auto"):"auto");
        return originalScrollTo(...args);
      };
      const originalScrollIntoView=Element.prototype.scrollIntoView;
      Element.prototype.scrollIntoView=function(...args){
        const options=args[0];
        window.__ppsScrollBehaviors.push(options&&typeof options==="object"?(options.behavior||"auto"):"auto");
        return originalScrollIntoView.apply(this,args);
      };
    });
    const mock=await mockSupabase(page,{role:"student",userId:STUDENT,fixtures:FIXTURES});
    await seedSupabaseSession(page,{userId:STUDENT,email:PARTICIPANT.email});
    await page.goto(BASE_URL+"#inicio",{waitUntil:"domcontentloaded"});
    await page.getByRole("navigation",{name:"Navegación principal"}).getByRole("button",{name:"Votaciones"}).click();
    await expect(page.locator(".public-list-page")).toBeVisible();
    await page.getByRole("navigation",{name:"Saltar a una categoría"}).getByRole("button",{name:/Ideas libres/}).click();
    await expect(page.locator("#category-libre")).toBeVisible();
    await expect(page).toHaveURL(/#votaciones\/libre$/);
    const behaviors=await page.evaluate(()=>window.__ppsScrollBehaviors);
    expect(behaviors.length).toBeGreaterThanOrEqual(2);
    expect(behaviors).not.toContain("smooth");
    expect(behaviors.every(behavior=>behavior==="auto")).toBe(true);
    expect(mock.requests.every(request=>request.intercepted)).toBe(true);
    await page.close();
  });
});
