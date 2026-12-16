import {test,expect} from "@playwright/test";
import {mockSupabase,seedSupabaseSession} from "./helpers/mock-supabase.js";

const ownerId="00000000-0000-4000-8000-000000000901";
const participant={
 id:"00000000-0000-4000-8000-000000000501",
 user_id:"00000000-0000-4000-8000-000000000601",
 email:"estudiante-fixture@example.test",
 first_name:"Estudiante",second_name:"Prueba",last_name:"Sintético",second_last_name:"",
 group_name:"12° A",is_active:true,created_at:"2026-01-04T12:00:00Z"
};
const proposal={
 id:"00000000-0000-4000-8000-000000000701",
 title:"Fixture · propuesta de panel",description:"No representa datos reales.",
 category:"prenda",image_url:null,status:"open",
 starts_at:"2026-01-01T00:00:00Z",ends_at:"2027-01-01T00:00:00Z",
 results_published:false,created_by:ownerId,
 created_at:"2026-01-04T12:00:00Z",updated_at:"2026-01-04T12:00:00Z"
};
const expiredProposal={
 id:"00000000-0000-4000-8000-000000000711",
 title:"Fixture · propuesta vencida",description:"El plazo terminó; el Owner debe cerrar el proceso.",
 category:"libre",image_url:null,status:"open",
 starts_at:"2026-01-01T00:00:00Z",ends_at:"2026-01-02T00:00:00Z",
 results_published:false,created_by:ownerId,
 created_at:"2026-01-04T12:00:00Z",updated_at:"2026-01-04T12:00:00Z"
};

test("owner dashboard loads synthetic data and keeps the edit modal keyboard-safe",async({page})=>{
 const mock=await mockSupabase(page,{
  role:"owner",userId:ownerId,
  fixtures:{
   participants:[participant],proposals:[proposal,expiredProposal],
   options:[{id:"00000000-0000-4000-8000-000000000702",proposal_id:proposal.id,label:"Opción de fixture",description:null,sort_order:0},{id:"00000000-0000-4000-8000-000000000712",proposal_id:expiredProposal.id,label:"Opción vencida",description:null,sort_order:0}],
   votes:[],tallies:[],invites:[],
   roles:[{user_id:ownerId,role:"owner",assigned_by:ownerId,created_at:"2026-01-01T00:00:00Z"}],audit:[]
  }
 });
 await seedSupabaseSession(page,{userId:ownerId,email:"owner@example.test"});
 const pageErrors=[];page.on("pageerror",error=>pageErrors.push(error.message));
 await page.goto("#admin",{waitUntil:"domcontentloaded"});
 await expect(page.getByRole("heading",{name:"Resumen general"})).toBeVisible({timeout:15000});
 const nav=page.getByRole("navigation",{name:"Navegación administrativa"});
 await expect(nav.getByRole("button",{name:"Votaciones y resultados"})).toBeVisible();
 await expect(nav.getByRole("button",{name:"Administradores"})).toBeVisible();
 await expect(nav.getByRole("button",{name:/^Actividad\s+Historial y exportación de cambios$/})).toBeVisible();
 await expect(page.getByText("1 vencidas por cerrar")).toBeVisible();

 await nav.getByRole("button",{name:"Propuestas"}).click();
 await expect(page.getByText("Vencida · pendiente de cierre")).toBeVisible();
 await expect(page.getByText("El plazo de votación terminó. No se admiten nuevos votos; Owner debe cerrar el proceso para finalizar su estado.")).toBeVisible();
 await expect(page.locator(".pps-proposal-row").filter({hasText:"Fixture · propuesta vencida"}).getByRole("button",{name:"Cerrar votación"})).toBeVisible();

 await nav.getByRole("button",{name:"Votaciones y resultados"}).click();
 await expect(page.getByText(/VENCIDA · PENDIENTE DE CIERRE/)).toBeVisible();

 await nav.getByRole("button",{name:"Participantes"}).click();
 await expect(page.getByRole("heading",{name:"Participantes",exact:true,level:1})).toBeVisible();
 await expect(page.getByText("estudiante-fixture@example.test")).toBeVisible();
 const edit=page.locator('button[title="Editar participante"]').first();
 await expect(edit).toBeVisible();
 await edit.click();
 const dialog=page.getByRole("dialog",{name:"Modificar participante"});
 await expect(dialog).toBeVisible();
 const close=dialog.locator("[data-modal-initial-focus]");
 await expect(close).toBeFocused();
 await page.keyboard.press("Shift+Tab");
 await expect(dialog.locator("button").last()).toBeFocused();
 await page.keyboard.press("Escape");
 await expect(dialog).toHaveCount(0);
 await expect(edit).toBeFocused();
 expect(pageErrors).toEqual([]);
 expect(mock.requests.length).toBeGreaterThan(0);
 expect(mock.requests.every(request=>request.intercepted)).toBe(true);
 expect(mock.requests.some(request=>request.path==="/rest/v1/admin_audit_log")).toBe(true);
});

test("co-owner can access invitations but not owner-only review or audit modules",async({page})=>{
 const mock=await mockSupabase(page,{role:"coowner",userId:ownerId});
 await seedSupabaseSession(page,{userId:ownerId,email:"coowner@example.test"});
 await page.goto("#admin",{waitUntil:"domcontentloaded"});
 await expect(page.getByRole("heading",{name:"Resumen general"})).toBeVisible({timeout:15000});
 const nav=page.getByRole("navigation",{name:"Navegación administrativa"});
 await expect(nav.getByRole("button",{name:"Administradores"})).toBeVisible();
 await expect(nav.getByRole("button",{name:"Votaciones y resultados"})).toHaveCount(0);
 await expect(nav.getByRole("button",{name:/^Actividad\s+Historial de cambios$/})).toHaveCount(0);
 expect(mock.requests.every(request=>request.intercepted)).toBe(true);
});

test("administrative role changes are refreshed when the session regains focus",async({page})=>{
 const mock=await mockSupabase(page,{role:"owner",userId:ownerId});
 await seedSupabaseSession(page,{userId:ownerId,email:"owner@example.test"});
 await page.goto("#admin",{waitUntil:"domcontentloaded"});
 await expect(page.getByRole("heading",{name:"Resumen general"})).toBeVisible({timeout:15000});

 mock.data.roles[0].role="student";
 await page.evaluate(()=>window.dispatchEvent(new Event("focus")));

 await expect(page.getByRole("heading",{name:/Cuenta sin permisos/})).toBeVisible({timeout:10000});
 await expect(page.locator(".pps-admin-shell")).toHaveCount(0);
});

test("student session cannot enter the administration dashboard",async({page})=>{
 const mock=await mockSupabase(page,{role:"student",userId:ownerId});
 await seedSupabaseSession(page,{userId:ownerId,email:"student@example.test"});
 await page.goto("#admin",{waitUntil:"domcontentloaded"});
 await expect(page.getByRole("heading",{name:/Cuenta sin permisos/})).toBeVisible({timeout:15000});
 await expect(page.locator(".pps-admin-shell")).toHaveCount(0);
 expect(mock.requests.every(request=>request.intercepted)).toBe(true);
});


test("participant directory stays a compact, keyboard-scrollable table on narrow phones",async({page},testInfo)=>{
 const groups=["A","B","C","D","E","F","G","H","I","J","K","L","M","N","Ñ","O","P","Q","R","S","T","U","V","W","X","Y"];
 const firstNames=["Ana","Beatriz","Carlos","Daniela","Elena"];
 const lastNames=["Álvarez","Bermúdez","Cedeño","Díaz","Espinosa"];
 const directoryParticipants=[
  {...participant,academic_year:"12°",group_name:"A"},
  ...Array.from({length:49},(_,index)=>({
   ...participant,
   id:"00000000-0000-4000-8000-"+String(2000+index).padStart(12,"0"),
   user_id:null,
   first_name:firstNames[index%firstNames.length],
   second_name:null,
   last_name:lastNames[Math.floor(index/firstNames.length)%lastNames.length],
   second_last_name:null,
   email:"directorio-"+String(index+1).padStart(2,"0")+"@example.test",
   academic_year:"12°",
   group_name:groups[index%groups.length],
   is_active:index%7!==0,
   created_at:"2026-01-"+String((index%28)+1).padStart(2,"0")+"T12:00:00Z"
  }))
 ];
 const mock=await mockSupabase(page,{
  role:"owner",userId:ownerId,
  fixtures:{
   participants:directoryParticipants,proposals:[proposal,expiredProposal],
   options:[{id:"00000000-0000-4000-8000-000000000702",proposal_id:proposal.id,label:"Opción de fixture",description:null,sort_order:0},{id:"00000000-0000-4000-8000-000000000712",proposal_id:expiredProposal.id,label:"Opción vencida",description:null,sort_order:0}],
   votes:[],tallies:[],invites:[],
   roles:[{user_id:ownerId,role:"owner",assigned_by:ownerId,created_at:"2026-01-01T00:00:00Z"}],audit:[]
  }
 });
 await seedSupabaseSession(page,{userId:ownerId,email:"owner@example.test"});
 await page.setViewportSize({width:390,height:844});
 await page.goto("#admin",{waitUntil:"domcontentloaded"});
 await expect(page.getByRole("heading",{name:"Resumen general"})).toBeVisible({timeout:15000});
 const nav=page.getByRole("navigation",{name:"Navegación administrativa"});
 await nav.getByRole("button",{name:"Participantes"}).click();
 await expect(page.getByText(participant.email)).toBeVisible({timeout:10000});
 await expect(page.getByRole("combobox",{name:"Filas por página"})).toHaveValue("50");
 await expect(page.locator(".pps-participants-table tbody tr")).toHaveCount(50);

 for(const width of [320,360,390,430,560]){
  await page.setViewportSize({width,height:844});
  const region=page.getByRole("region",{name:/Directorio de participantes/});
  await expect(region).toBeVisible();
  const metrics=await region.evaluate((element)=>{
   const table=element.querySelector(".pps-participants-table");
   const row=table?.querySelector("tbody tr:not(:has([colspan]))");
   const action=row?.querySelector(".pps-row-actions button")?.getBoundingClientRect();
   return {
    viewport:window.innerWidth,
    documentWidth:document.documentElement.scrollWidth,
    regionWidth:element.clientWidth,
    tableWidth:table?.scrollWidth??0,
    headerDisplay:table?getComputedStyle(table.tHead).display:"",
    rowDisplay:row?getComputedStyle(row).display:"",
    rowHeight:row?.getBoundingClientRect().height??0,
    actionHeight:action?.height??0,
    tabIndex:element.getAttribute("tabindex")
   };
  });
  expect(metrics.documentWidth,"page overflow at "+width+"px: "+JSON.stringify(metrics)).toBeLessThanOrEqual(width);
  expect(metrics.headerDisplay).not.toBe("none");
  expect(metrics.rowDisplay).toBe("table-row");
  expect(metrics.tableWidth).toBeGreaterThan(metrics.regionWidth);
  expect(metrics.rowHeight,"participant row became a tall card at "+width+"px").toBeLessThan(100);
  expect(metrics.actionHeight,"participant action target is too small at "+width+"px").toBeGreaterThanOrEqual(40);
  expect(metrics.tabIndex).toBe("0");
  if(width===390){
   await region.focus();
   expect(await region.evaluate(element=>element===document.activeElement),"participant table region must receive keyboard focus").toBe(true);
   const before=await region.evaluate(element=>element.scrollLeft);
   await page.keyboard.press("ArrowRight");
   const after=await region.evaluate(element=>element.scrollLeft);
   expect(after,"ArrowRight must advance the focused participant table").toBeGreaterThan(before);
   await page.keyboard.press("ArrowLeft");
   const back=await region.evaluate(element=>element.scrollLeft);
   expect(back,"ArrowLeft must return the focused participant table").toBeLessThan(after);
   await region.evaluate(element=>{element.scrollLeft=0;});
   await page.screenshot({path:testInfo.outputPath("participants-mobile-390.png"),fullPage:true});
   await region.evaluate(element=>{element.scrollLeft=element.scrollWidth;});
   await page.screenshot({path:testInfo.outputPath("participants-mobile-390-right.png"),fullPage:true});
   await region.evaluate(element=>{element.scrollLeft=0;});
  }
 }
 await page.setViewportSize({width:1366,height:900});
 const desktopRegion=page.getByRole("region",{name:/Directorio de participantes/});
 const desktopMetrics=await desktopRegion.evaluate(element=>{
  const table=element.querySelector(".pps-participants-table");
  const row=table?.querySelector("tbody tr:not(:has([colspan]))");
  return {documentWidth:document.documentElement.scrollWidth,viewport:innerWidth,rowDisplay:row?getComputedStyle(row).display:"",rowHeight:row?.getBoundingClientRect().height??0};
 });
 expect(desktopMetrics.documentWidth).toBeLessThanOrEqual(1366);
 expect(desktopMetrics.rowDisplay).toBe("table-row");
 expect(desktopMetrics.rowHeight).toBeLessThan(100);
 await page.screenshot({path:testInfo.outputPath("participants-desktop-1366.png"),fullPage:true});
 expect(mock.requests.every(request=>request.intercepted)).toBe(true);
});


test("administrative access keeps a clear form over the layered PPS background",async({page},testInfo)=>{
 const mock=await mockSupabase(page,{role:"owner",userId:ownerId});
 const pageErrors=[];page.on("pageerror",error=>pageErrors.push(error.message));
 await page.goto("#admin",{waitUntil:"domcontentloaded"});
 await expect(page.getByRole("heading",{name:/Acceso administrativo/})).toBeVisible({timeout:15000});
 await expect(page.getByRole("button",{name:/Continuar con Google/})).toBeVisible();
 await expect(page.getByLabel("Correo electrónico")).toBeVisible();
 // Screenshots must show the usable gateway, not the timed institutional welcome overlay.
 await expect(page.locator(".pps-welcome-loader")).toBeHidden({timeout:5000});

 const contrast=await page.locator(".admin-gateway-card").evaluate(card=>{
  const luminance=color=>{
   const values=color.match(/[\d.]+/g)?.slice(0,3).map(Number);
   if(!values||values.length!==3) return null;
   const channels=values.map(value=>{const channel=value/255;return channel<=0.04045?channel/12.92:((channel+0.055)/1.055)**2.4;});
   return channels[0]*0.2126+channels[1]*0.7152+channels[2]*0.0722;
  };
  const surface=getComputedStyle(card);
  const background=surface.backgroundColor;
  const base=luminance(background);
  const selectors={
   kicker:".admin-access-kicker",
   heading:".admin-login-copy h2",
   headingAccent:".admin-login-copy h2 em",
   description:".admin-login-copy p",
   divider:".canyon-divider",
   emailLabel:".admin-gateway-auth label[for=gateway-email]",
   securityNote:".admin-login-foot span"
  };
  const text=Object.fromEntries(Object.entries(selectors).map(([name,selector])=>{
   const node=card.querySelector(selector);
   if(!node) return [name,null];
   const foreground=luminance(getComputedStyle(node).color);
   return [name,base===null||foreground===null?null:(Math.max(base,foreground)+0.05)/(Math.min(base,foreground)+0.05)];
  }));
  return {background,backgroundImage:surface.backgroundImage,text};
 });
 expect(contrast.background).toBe("rgb(255, 255, 255)");
 expect(contrast.backgroundImage).toBe("none");
 for(const [label,ratio] of Object.entries(contrast.text)){
  expect(ratio,"Administrative gateway "+label+" contrast must meet 4.5:1").not.toBeNull();
  expect(ratio,"Administrative gateway "+label+" contrast").toBeGreaterThanOrEqual(4.5);
 }

 for(const {width,height,name} of [
  {name:"mobile-360",width:360,height:640},
  {name:"mobile-390",width:390,height:844},
  {name:"mobile-430",width:430,height:932},
  {name:"tablet-portrait-768",width:768,height:1024},
  {name:"tablet-landscape-1024",width:1024,height:768},
  {name:"laptop-1366",width:1366,height:768},
  {name:"desktop-1440",width:1440,height:900},
  {name:"desktop-wide-1920",width:1920,height:1080}
]){
  await page.setViewportSize({width,height});
  await expect(page.getByLabel("Correo electrónico")).toBeVisible();
  await expect(page.getByRole("button",{name:/Continuar con Google/})).toBeVisible();
  const metrics=await page.locator(".admin-gateway").evaluate((element)=>{
   const card=element.querySelector(".admin-gateway-card");
   return {
    viewport:window.innerWidth,
    documentWidth:document.documentElement.scrollWidth,
    cardWidth:card?.getBoundingClientRect().width??0,
    cardLeft:card?.getBoundingClientRect().left??0,
    cardRight:card?.getBoundingClientRect().right??0,
    pageBefore:getComputedStyle(element,"::before").display,
    pageAfter:getComputedStyle(element,"::after").display,
    cardAfter:card?getComputedStyle(card,"::after").display:"",
    background:getComputedStyle(element).backgroundImage
   };
  });
  expect(metrics.documentWidth,"admin login overflow at "+width+"px").toBeLessThanOrEqual(width);
  expect(metrics.cardWidth).toBeGreaterThan(0);
  expect(metrics.cardLeft).toBeGreaterThanOrEqual(-1);
  expect(metrics.cardRight).toBeLessThanOrEqual(width+1);
  expect(metrics.pageBefore).toBe("none");
  expect(metrics.pageAfter).toBe("none");
  expect(metrics.cardAfter).toBe("none");
  expect(metrics.background).toContain("radial-gradient");
  await page.screenshot({path:testInfo.outputPath("admin-access-"+name+".png"),fullPage:true,animations:"disabled"});
 }
 expect(pageErrors).toEqual([]);
 expect(mock.requests.every(request=>request.intercepted)).toBe(true);
});


test("mobile guest admin gateway avoids layout shift while its credential card settles",async({page})=>{
 const mock=await mockSupabase(page,{});
 const cdp=await page.context().newCDPSession(page);
 await cdp.send("Network.enable");
 await cdp.send("Network.setCacheDisabled",{cacheDisabled:true});
 await cdp.send("Network.emulateNetworkConditions",{
  offline:false,latency:562,downloadThroughput:180000,uploadThroughput:84375,connectionType:"cellular4g"
 });
 await cdp.send("Emulation.setCPUThrottlingRate",{rate:4});
 await page.setViewportSize({width:390,height:844});
 await page.addInitScript(()=>{
  window.__ppsGatewayLayoutShifts=[];
  if("PerformanceObserver" in window&&PerformanceObserver.supportedEntryTypes?.includes("layout-shift")){
   new PerformanceObserver(list=>{
    for(const entry of list.getEntries()){
     if(!entry.hadRecentInput) window.__ppsGatewayLayoutShifts.push({
      value:entry.value,time:entry.startTime,
      sources:(entry.sources||[]).map(source=>({
       selector:source.node?.tagName?.toLowerCase()||null,
       previousY:source.previousRect?.y??null,currentY:source.currentRect?.y??null
      }))
     });
    }
   }).observe({type:"layout-shift",buffered:true});
  }
 });
 await page.goto("#admin",{waitUntil:"domcontentloaded"});
 await expect(page.getByRole("heading",{name:/Acceso administrativo/})).toBeVisible({timeout:20000});
 await expect(page.getByRole("button",{name:/Continuar con Google/})).toBeVisible();
 await expect(page.getByLabel("Correo electrónico")).toBeVisible();
 await expect(page.locator(".pps-welcome-loader")).toBeHidden({timeout:10000});
 await page.evaluate(()=>document.fonts.ready);
 await page.waitForTimeout(1400);
 const metrics=await page.evaluate(()=>{
  const entries=window.__ppsGatewayLayoutShifts||[];
  const sessions=[];
  for(const entry of entries.slice().sort((a,b)=>a.time-b.time)){
   let session=sessions[sessions.length-1];
   if(!session||entry.time-session.startTime>5000||entry.time-session.lastTime>1000){
    session={startTime:entry.time,lastTime:entry.time,value:0,count:0};
    sessions.push(session);
   }
   session.value+=entry.value;session.lastTime=entry.time;session.count++;
  }
  const worst=sessions.reduce((best,item)=>item.value>best.value?item:best,{value:0,count:0});
  const content=document.querySelector(".admin-gateway-content");
  return {
   cls:Number(worst.value.toFixed(6)),
   shiftCount:entries.length,
   alignContent:content?getComputedStyle(content).alignContent:null,
   headingY:document.querySelector(".admin-gateway-heading")?.getBoundingClientRect().y??null,
   cardY:document.querySelector(".admin-gateway-card")?.getBoundingClientRect().y??null,
   entries
  };
 });
 expect(metrics.alignContent).toBe("start");
 expect(metrics.cls,"mobile admin gateway CLS must remain below 0.1: "+JSON.stringify(metrics.entries)).toBeLessThan(0.1);
 expect(mock.requests.every(request=>request.intercepted)).toBe(true);
});
 
test("all owner administration sections remain usable across the responsive matrix",async({page},testInfo)=>{
 const mock=await mockSupabase(page,{
  role:"owner",userId:ownerId,
  fixtures:{
   participants:[participant],proposals:[proposal,expiredProposal],
   options:[{id:"00000000-0000-4000-8000-000000000702",proposal_id:proposal.id,label:"Opción de fixture",description:null,sort_order:0},{id:"00000000-0000-4000-8000-000000000712",proposal_id:expiredProposal.id,label:"Opción vencida",description:null,sort_order:0}],
   votes:[],tallies:[],invites:[],
   roles:[{user_id:ownerId,role:"owner",assigned_by:ownerId,created_at:"2026-01-01T00:00:00Z"}],audit:[]
  }
 });
 await seedSupabaseSession(page,{userId:ownerId,email:"owner@example.test"});
 await page.setViewportSize({width:390,height:844});
 await page.goto("#admin",{waitUntil:"domcontentloaded"});
 await expect(page.getByRole("heading",{name:"Resumen general"})).toBeVisible({timeout:15000});
 const sections=[
  ["Estado general y actividad","Resumen general"],
  ["Directorio y operaciones escolares","Participantes"],
  ["Ideas y ciclo de votación","Propuestas"],
  ["Recuento, revisión y exportaciones","Votaciones y resultados"],
  ["Invitaciones y roles del equipo","Administradores"],
  ["Control exclusivo del Owner","Permisos del equipo"],
  ["Historial y exportación de cambios","Registro de actividad"]
 ];
 const nav=page.getByRole("navigation",{name:"Navegación administrativa"});
 for(const [width,height] of [[320,640],[360,800],[390,844],[430,900],[768,1024],[1024,768],[1366,900]]){
  await page.setViewportSize({width,height});
  for(const [label,heading] of sections){
   await nav.locator('button[title="'+label+'"]').click();
   await expect(page.locator(".pps-page-heading h1")).toHaveText(heading);
   if(label==="Ideas para votar"){
    const proposalFilters=await page.locator(".pps-proposal-filter-actions select").evaluateAll(nodes=>nodes.map(node=>{
     const styles=window.getComputedStyle(node);
     const context=document.createElement("canvas").getContext("2d");
     const selectedLabel=node.selectedOptions[0]?.textContent?.trim()||"";
     if(!context)return {width:0,containerWidth:0,selectedLabel,selectedLabelWidth:Infinity,availableTextWidth:0};
     context.font=`${styles.fontWeight} ${styles.fontSize} ${styles.fontFamily}`;
     const selectedLabelWidth=context.measureText(selectedLabel).width;
     const horizontalPadding=Number.parseFloat(styles.paddingLeft)+Number.parseFloat(styles.paddingRight);
     return {
      width:node.getBoundingClientRect().width,
      containerWidth:node.parentElement.getBoundingClientRect().width,
      selectedLabel,
      selectedLabelWidth,
      availableTextWidth:node.clientWidth-horizontalPadding-24
     };
    }));
    expect(proposalFilters).toHaveLength(2);
    for(const filter of proposalFilters){
     if(width<=560){
      expect(filter.width,"proposal filter must fill its mobile toolbar at "+width+"px").toBeGreaterThanOrEqual(filter.containerWidth-1);
     }
     expect(
      filter.selectedLabelWidth,
      "proposal filter label \""+filter.selectedLabel+"\" must fit at "+width+"px"
     ).toBeLessThanOrEqual(filter.availableTextWidth);
    }
   }
   const metrics=await page.evaluate(()=>{
    const heading=document.querySelector(".pps-page-heading h1");
    const content=document.querySelector(".pps-admin-content");
    const nav=document.querySelector(".pps-admin-nav");
    const navRect=nav?.getBoundingClientRect();
    const navButtons=[...(nav?.querySelectorAll("button")||[])].map(button=>button.getBoundingClientRect());
    return {
     viewport:window.innerWidth,
     documentWidth:document.documentElement.scrollWidth,
     headingLeft:heading?.getBoundingClientRect().left??0,
     headingRight:heading?.getBoundingClientRect().right??0,
     contentRight:content?.getBoundingClientRect().right??0,
     contentLeft:content?.getBoundingClientRect().left??0,
     navScrollWidth:nav?.scrollWidth??0,
     navClientWidth:nav?.clientWidth??0,
     navButtonCount:navButtons.length,
     navButtonMaxOverflow:navRect&&navButtons.length
      ? Math.max(...navButtons.map(rect=>Math.max(navRect.left-rect.left,rect.right-navRect.right,0)))
      : 0
    };
   });
   expect(metrics.documentWidth,"horizontal overflow in "+label+" at "+width+"px").toBeLessThanOrEqual(width);
   expect(metrics.headingLeft,"heading clipped on the left in "+label+" at "+width+"px").toBeGreaterThanOrEqual(-1);
   expect(metrics.headingRight,"heading clipped in "+label+" at "+width+"px").toBeLessThanOrEqual(width+1);
   expect(metrics.contentRight,"admin content outside viewport in "+label+" at "+width+"px").toBeLessThanOrEqual(width+1);
   expect(metrics.contentLeft).toBeGreaterThanOrEqual(-1);
   expect(metrics.navScrollWidth,"admin navigation must not require horizontal scrolling at "+width+"px: "+JSON.stringify(metrics)).toBeLessThanOrEqual(metrics.navClientWidth+2);
   expect(metrics.navButtonCount).toBe(7);
   expect(metrics.navButtonMaxOverflow,"an admin navigation item is visibly clipped at "+width+"px: "+JSON.stringify(metrics)).toBeLessThanOrEqual(2);
   if(width===390||width===1366){
    const filename=label.toLowerCase().replace(/[^a-z0-9]+/g,"-");
    await page.screenshot({path:testInfo.outputPath("admin-"+filename+"-"+width+".png"),fullPage:true});
   }
  }
 }
 expect(mock.requests.every(request=>request.intercepted)).toBe(true);
});


test("Owner can manage delegated Admin and Co-owner permissions independently",async({page})=>{
 const adminId="00000000-0000-4000-8000-000000000902";
 const coownerId="00000000-0000-4000-8000-000000000903";
 const mock=await mockSupabase(page,{
  role:"owner",userId:ownerId,
  fixtures:{roles:[
   {user_id:ownerId,role:"owner",email:"owner@example.test",assigned_by:ownerId,created_at:"2026-01-01T00:00:00Z"},
   {user_id:adminId,role:"admin",email:"admin-permissions@example.test",assigned_by:ownerId,created_at:"2026-01-01T00:00:00Z"},
   {user_id:coownerId,role:"coowner",email:"coowner-permissions@example.test",assigned_by:ownerId,created_at:"2026-01-01T00:00:00Z"}
  ]}
 });
 await seedSupabaseSession(page,{userId:ownerId,email:"owner@example.test"});
 await page.goto("#admin",{waitUntil:"domcontentloaded"});
 await expect(page.getByRole("heading",{name:"Resumen general"})).toBeVisible({timeout:15000});
 const nav=page.getByRole("navigation",{name:"Navegación administrativa"});
 await nav.getByRole("button",{name:"Permisos del equipo"}).click();
 await expect(page.getByRole("heading",{name:"Centro de permisos"})).toBeVisible();
 await expect(page.getByText("Protección permanente de Owner")).toBeVisible();
 await expect.poll(()=>mock.rpcCalls.some(call=>call.name==="owner_list_staff_roles")).toBe(true);
 await expect(page.locator(".pps-notice.is-error")).toHaveCount(0);
 const coowner=page.locator(".pps-permission-member").filter({hasText:"coowner-permissions@example.test"});
 await expect(coowner).toBeVisible();
 await coowner.click();
 const dashboardPermission=page.getByRole("checkbox",{name:"Ver el panel general activo"});
 await expect(dashboardPermission).toBeChecked();
 await dashboardPermission.click();
 await expect(page.getByText("Permiso desactivado. La configuración ya está guardada.")).toBeVisible();
 expect(mock.rpcCalls.some(call=>call.name==="owner_set_staff_permissions"&&
  call.body.p_user_id===coownerId&&
  Array.isArray(call.body.p_enabled_permissions)&&
  !call.body.p_enabled_permissions.includes("dashboard:read"))).toBe(true);
 const admin=page.locator(".pps-permission-member").filter({hasText:"admin-permissions@example.test"});
 await admin.click();
 await expect(page.getByRole("heading",{name:"admin-permissions@example.test"})).toBeVisible();
 await expect(page.getByRole("checkbox",{name:"Ver el panel general activo"})).toBeChecked();
 expect(mock.data.staffPermissionOverrides[adminId]).toBeUndefined();
 expect(mock.requests.every(request=>request.intercepted)).toBe(true);
});


test("Owner can see the complete Admin and Co-owner roster",async({page})=>{
 const adminId="00000000-0000-4000-8000-000000000909";
 const coownerId="00000000-0000-4000-8000-000000000910";
 const mock=await mockSupabase(page,{
  role:"owner",userId:ownerId,
  fixtures:{roles:[
   {user_id:ownerId,role:"owner",email:"owner@example.test",assigned_by:ownerId,created_at:"2026-01-01T00:00:00Z"},
   {user_id:adminId,role:"admin",email:"owner-roster-admin@example.test",assigned_by:ownerId,created_at:"2026-01-02T00:00:00Z"},
   {user_id:coownerId,role:"coowner",email:"owner-roster-coowner@example.test",assigned_by:ownerId,created_at:"2026-01-03T00:00:00Z"}
  ]}
 });
 await seedSupabaseSession(page,{userId:ownerId,email:"owner@example.test"});
 await page.goto("#admin",{waitUntil:"domcontentloaded"});
 await expect(page.getByRole("heading",{name:"Resumen general"})).toBeVisible({timeout:15000});
 const nav=page.getByRole("navigation",{name:"Navegación administrativa"});
 const teamButton=nav.getByRole("button",{name:"Administradores"});
 await expect(teamButton).toBeVisible();
 await teamButton.click();
 const adminRow=page.locator(".pps-team-row").filter({hasText:"owner-roster-admin@example.test"});
 const coownerRow=page.locator(".pps-team-row").filter({hasText:"owner-roster-coowner@example.test"});
 await expect(adminRow).toBeVisible({timeout:10000});
 await expect(coownerRow).toBeVisible({timeout:10000});
 await expect(adminRow.locator('select[aria-label="Cambiar rol de owner-roster-admin@example.test"]')).toHaveValue("admin");
 await expect(coownerRow.locator('select[aria-label="Cambiar rol de owner-roster-coowner@example.test"]')).toHaveValue("coowner");
 await expect(page.locator(".pps-notice.is-error")).toHaveCount(0);
 expect(mock.rpcCalls.some(call=>call.name==="owner_list_staff_roles")).toBe(true);
 expect(mock.requests.every(request=>request.intercepted)).toBe(true);
});


test("Owner roster RPC matches SQL ordering, projection and claimed fields",async({page})=>{
 const adminZ="00000000-0000-4000-8000-000000000920";
 const adminA="00000000-0000-4000-8000-000000000921";
 const coowner="00000000-0000-4000-8000-000000000922";
 const mock=await mockSupabase(page,{
  role:"owner",userId:ownerId,
  fixtures:{roles:[
   {user_id:ownerId,role:"owner",email:"owner@example.test",assigned_by:ownerId,created_at:"2026-01-01T00:00:00Z"},
   {user_id:adminZ,role:"admin",email:"z-admin@example.test",assigned_by:ownerId,created_at:"2026-01-02T00:00:00Z",claimed_by:"wrong-user",claimed_at:"2026-02-01T00:00:00Z"},
   {user_id:adminA,role:"admin",email:"a-admin@example.test",assigned_by:ownerId,created_at:"2026-01-03T00:00:00Z",claimed_by:"wrong-user",claimed_at:"2026-02-02T00:00:00Z"},
   {user_id:coowner,role:"coowner",email:"team-coowner@example.test",assigned_by:ownerId,created_at:"2026-01-04T00:00:00Z"},
   {user_id:"00000000-0000-4000-8000-000000000923",role:"student",email:"student@example.test",created_at:"2026-01-05T00:00:00Z"}
  ]}
 });
 await seedSupabaseSession(page,{userId:ownerId,email:"owner@example.test"});
 await page.goto("#admin",{waitUntil:"domcontentloaded"});
 await expect(page.locator(".pps-admin-shell")).toBeVisible({timeout:15000});
 await expect.poll(()=>mock.rpcCalls.filter(call=>call.name==="owner_list_staff_roles").length,{timeout:15000}).toBeGreaterThan(0);
 await expect(page.locator(".pps-loading")).toHaveCount(0,{timeout:15000});
 const callsBefore=mock.rpcCalls.filter(call=>call.name==="owner_list_staff_roles").length;
 const response=await page.evaluate(async()=>{
  const result=await fetch("/rest/v1/rpc/owner_list_staff_roles",{method:"POST",headers:{"Content-Type":"application/json"},body:"{}"});
  return {status:result.status,body:await result.json()};
 });
 expect(response.status).toBe(200);
 expect(response.body).toEqual([
  {user_id:adminA,claimed_by:adminA,email:"a-admin@example.test",role:"admin",assigned_by:ownerId,created_at:"2026-01-03T00:00:00Z",claimed_at:"2026-01-03T00:00:00Z"},
  {user_id:adminZ,claimed_by:adminZ,email:"z-admin@example.test",role:"admin",assigned_by:ownerId,created_at:"2026-01-02T00:00:00Z",claimed_at:"2026-01-02T00:00:00Z"},
  {user_id:coowner,claimed_by:coowner,email:"team-coowner@example.test",role:"coowner",assigned_by:ownerId,created_at:"2026-01-04T00:00:00Z",claimed_at:"2026-01-04T00:00:00Z"}
 ]);
 expect(mock.rpcCalls.filter(call=>call.name==="owner_list_staff_roles")).toHaveLength(callsBefore+1);
 expect(mock.requests.every(request=>request.intercepted)).toBe(true);
});


test("Co-owner without delegated roles:manage is denied the staff roster RPC",async({page})=>{
 const coownerId="00000000-0000-4000-8000-000000000924";
 const mock=await mockSupabase(page,{
  role:"coowner",userId:coownerId,
  fixtures:{roles:[
   {user_id:coownerId,role:"coowner",email:"coowner@example.test",assigned_by:ownerId,created_at:"2026-01-01T00:00:00Z"},
   {user_id:"00000000-0000-4000-8000-000000000925",role:"admin",email:"admin@example.test",assigned_by:ownerId,created_at:"2026-01-02T00:00:00Z"}
  ]}
 });
 await seedSupabaseSession(page,{userId:coownerId,email:"coowner@example.test"});
 await page.goto("#admin",{waitUntil:"domcontentloaded"});
 await expect(page.locator(".pps-admin-shell")).toBeVisible({timeout:15000});
 const callsBefore=mock.rpcCalls.filter(call=>call.name==="owner_list_staff_roles").length;
 const response=await page.evaluate(async()=>{
  const result=await fetch("/rest/v1/rpc/owner_list_staff_roles",{method:"POST",headers:{"Content-Type":"application/json"},body:"{}"});
  return {status:result.status,body:await result.json()};
 });
 expect(response.status).toBe(403);
 expect(response.body.message).toBe("Insufficient permissions to list administrative roles.");
 expect(mock.rpcCalls.filter(call=>call.name==="owner_list_staff_roles")).toHaveLength(callsBefore+1);
 expect(mock.requests.every(request=>request.intercepted)).toBe(true);
});


test("Owner receives a visible notice when the staff-role roster RPC fails",async({page})=>{
 const adminId="00000000-0000-4000-8000-000000000906";
 const mock=await mockSupabase(page,{
  role:"owner",userId:ownerId,
  fixtures:{roles:[
   {user_id:ownerId,role:"owner",email:"owner@example.test",assigned_by:ownerId,created_at:"2026-01-01T00:00:00Z"},
   {user_id:adminId,role:"admin",email:"roster-admin@example.test",assigned_by:ownerId,created_at:"2026-01-02T00:00:00Z"}
  ]},
  rpcFailures:{owner_list_staff_roles:{status:500,message:"Synthetic staff roster failure."}}
 });
 await seedSupabaseSession(page,{userId:ownerId,email:"owner@example.test"});
 await page.goto("#admin",{waitUntil:"domcontentloaded"});
 await expect(page.getByRole("heading",{name:"Resumen general"})).toBeVisible({timeout:15000});
 await expect(page.locator(".pps-notice.is-error")).toContainText("Synthetic staff roster failure.",{timeout:15000});
 expect(mock.rpcCalls.some(call=>call.name==="owner_list_staff_roles")).toBe(true);
 expect(mock.requests.every(request=>request.intercepted)).toBe(true);
});


test("Admin with delegated roles:manage can load the staff-role roster",async({page})=>{
 const adminId="00000000-0000-4000-8000-000000000904";
 const coownerId="00000000-0000-4000-8000-000000000905";
 const mock=await mockSupabase(page,{
  role:"admin",userId:adminId,
  fixtures:{
   roles:[
    {user_id:adminId,role:"admin",email:"admin-role-manager@example.test",assigned_by:ownerId,created_at:"2026-01-01T00:00:00Z"},
    {user_id:coownerId,role:"coowner",email:"delegated-coowner@example.test",assigned_by:ownerId,created_at:"2026-01-02T00:00:00Z"}
   ],
   staffPermissionOverrides:{[adminId]:["dashboard:read","roles:manage"]}
  }
 });
 await seedSupabaseSession(page,{userId:adminId,email:"admin-role-manager@example.test"});
 await page.goto("#admin",{waitUntil:"domcontentloaded"});
 await expect(page.getByRole("heading",{name:"Resumen general"})).toBeVisible({timeout:15000});
 const nav=page.getByRole("navigation",{name:"Navegación administrativa"});
 const teamButton=nav.getByRole("button",{name:"Administradores"});
 await expect(teamButton).toBeVisible();
 expect(mock.rpcCalls.some(call=>call.name==="owner_list_staff_roles")).toBe(true);
 await teamButton.click();
 await expect(page.getByText("delegated-coowner@example.test")).toBeVisible();
 await expect(page.locator('select[aria-label="Cambiar rol de delegated-coowner@example.test"]')).toHaveValue("coowner");
 expect(mock.requests.every(request=>request.intercepted)).toBe(true);
});

test("mobile touch can reach participant editing and the dialog stays inside the viewport",async({browser},testInfo)=>{
 const context=await browser.newContext({baseURL:testInfo.project.use.baseURL,viewport:{width:390,height:844},deviceScaleFactor:1,isMobile:true,hasTouch:true});
 const page=await context.newPage();
 const mock=await mockSupabase(page,{
  role:"owner",userId:ownerId,
  fixtures:{
   participants:[participant],proposals:[proposal,expiredProposal],
   options:[{id:"00000000-0000-4000-8000-000000000702",proposal_id:proposal.id,label:"Opción de fixture",description:null,sort_order:0},{id:"00000000-0000-4000-8000-000000000712",proposal_id:expiredProposal.id,label:"Opción vencida",description:null,sort_order:0}],
   votes:[],tallies:[],invites:[],
   roles:[{user_id:ownerId,role:"owner",assigned_by:ownerId,created_at:"2026-01-01T00:00:00Z"}],audit:[]
  }
 });
 await seedSupabaseSession(page,{userId:ownerId,email:"owner@example.test"});
 await page.goto("#admin",{waitUntil:"domcontentloaded"});
 await expect(page.getByRole("heading",{name:"Resumen general"})).toBeVisible({timeout:15000});
 const participantsButton=page.getByRole("navigation",{name:"Navegación administrativa"}).getByRole("button",{name:"Participantes"});
 await participantsButton.scrollIntoViewIfNeeded();
 const navBox=await participantsButton.boundingBox();
 expect(navBox).not.toBeNull();
 await page.touchscreen.tap(navBox.x+navBox.width/2,navBox.y+navBox.height/2);
 await expect(page.getByText(participant.email)).toBeVisible({timeout:10000});
 const region=page.getByRole("region",{name:/Directorio de participantes/});
 await region.evaluate(element=>{element.scrollLeft=element.scrollWidth;});
 const participantLabel=[participant.first_name,participant.second_name,participant.last_name,participant.second_last_name].filter(Boolean).join(" ");
 await expect(page.getByRole("button",{name:"Editar "+participantLabel})).toBeVisible();
 await expect(page.getByRole("button",{name:"Eliminar "+participantLabel})).toBeVisible();
 const editButton=page.locator('.pps-row-actions button[title="Editar participante"]').first();
 await editButton.scrollIntoViewIfNeeded();
 const editBox=await editButton.boundingBox();
 expect(editBox).not.toBeNull();
 expect(editBox.x).toBeGreaterThanOrEqual(0);
 expect(editBox.x+editBox.width).toBeLessThanOrEqual(391);
 await page.touchscreen.tap(editBox.x+editBox.width/2,editBox.y+editBox.height/2);
 const dialog=page.getByRole("dialog");
 await expect(dialog.getByRole("heading",{name:"Modificar participante"})).toBeVisible();
 await expect(dialog.getByLabel("Primer nombre")).toBeVisible();
 await expect(dialog.getByLabel("Grado / año")).toBeVisible();
 await expect(dialog.getByLabel("Grupo")).toBeVisible();
 const dialogMetrics=await dialog.evaluate(element=>{
  const rect=element.getBoundingClientRect();
  return {left:rect.left,right:rect.right,top:rect.top,bottom:rect.bottom,scrollHeight:element.scrollHeight,clientHeight:element.clientHeight,overflowY:getComputedStyle(element).overflowY};
 });
 expect(dialogMetrics.left).toBeGreaterThanOrEqual(-1);
 expect(dialogMetrics.right).toBeLessThanOrEqual(391);
 expect(dialogMetrics.top).toBeGreaterThanOrEqual(-1);
 expect(dialogMetrics.bottom).toBeLessThanOrEqual(845);
 if(dialogMetrics.scrollHeight>dialogMetrics.clientHeight+1) expect(dialogMetrics.overflowY).toMatch(/auto|scroll/);
 await dialog.getByLabel("Primer nombre").focus();
 const focusedInput=await dialog.getByLabel("Primer nombre").boundingBox();
 expect(focusedInput.y).toBeGreaterThanOrEqual(0);
 expect(focusedInput.y+focusedInput.height).toBeLessThanOrEqual(845);
 await page.screenshot({path:testInfo.outputPath("mobile-touch-participant-editor.png")});
 await page.setViewportSize({width:390,height:520});
 await dialog.getByLabel("Grupo").focus();
 const compactDialog=await dialog.boundingBox();
 const focusedGroup=await dialog.getByLabel("Grupo").boundingBox();
 expect(compactDialog.y).toBeGreaterThanOrEqual(0);
 expect(compactDialog.y+compactDialog.height).toBeLessThanOrEqual(521);
 expect(focusedGroup.y).toBeGreaterThanOrEqual(0);
 expect(focusedGroup.y+focusedGroup.height).toBeLessThanOrEqual(521);
 const compactMetrics=await dialog.evaluate(element=>({scrollHeight:element.scrollHeight,clientHeight:element.clientHeight,overflowY:getComputedStyle(element).overflowY}));
 if(compactMetrics.scrollHeight>compactMetrics.clientHeight+1) expect(compactMetrics.overflowY).toMatch(/auto|scroll/);
 await page.screenshot({path:testInfo.outputPath("mobile-touch-participant-editor-keyboard-height.png")});
 expect(mock.requests.every(request=>request.intercepted)).toBe(true);
 await context.close();
});


test("restoring an authenticated Owner session does not flash the public login gateway",async({page})=>{
  let releaseRoleLookup;
  const roleLookupGate=new Promise(resolve=>{releaseRoleLookup=resolve;});
  const mock=await mockSupabase(page,{role:"owner",userId:ownerId,roleLookupGate});
  await page.addInitScript(()=>{
    window.__ppsAdminGatewayEverMounted=false;
    const scan=()=>{
      if(document.querySelector(".admin-gateway:not(.admin-auth-pending)")){
        window.__ppsAdminGatewayEverMounted=true;
      }
    };
    const observer=new MutationObserver(scan);
    observer.observe(document,{childList:true,subtree:true});
    document.addEventListener("DOMContentLoaded",scan,{once:true});
  });
  await seedSupabaseSession(page,{userId:ownerId,email:"owner@example.test"});
  try{
    await page.goto("#admin",{waitUntil:"domcontentloaded"});
    await expect.poll(()=>mock.roleLookupRequests,{timeout:15000}).toBeGreaterThan(0);
    await expect(page.locator(".admin-auth-pending")).toBeVisible({timeout:5000});
    await expect(page.locator(".admin-auth-pending")).toHaveAttribute("aria-busy","true");
    await expect(page.locator(".admin-auth-pending-controls")).toBeVisible();
    await expect(page.locator(".admin-auth-pending-controls")).toHaveAttribute("aria-hidden","true");
    await expect(page.locator(".admin-auth-pending-controls button, .admin-auth-pending-controls input, .admin-auth-pending-controls select")).toHaveCount(0);
    await expect(page.locator(".admin-gateway-auth")).toHaveCount(0);
    await expect(page.locator(".pps-admin-shell")).toHaveCount(0);
  }finally{
    releaseRoleLookup();
  }
  await expect(page.getByRole("heading",{name:"Resumen general"})).toBeVisible({timeout:20000});
  await expect(page.locator(".admin-auth-pending")).toHaveCount(0);
  await expect(page.locator(".admin-gateway:not(.admin-auth-pending)")).toHaveCount(0);
  expect(await page.evaluate(()=>window.__ppsAdminGatewayEverMounted)).toBe(false);
  expect(mock.roleLookupRequests).toBeGreaterThan(0);
  expect(mock.requests.every(request=>request.intercepted)).toBe(true);
});

test("Owner administrative navigation keeps color feedback without positional motion when reduced",async({page})=>{
 const mock=await mockSupabase(page,{
  role:"owner",userId:ownerId,
  fixtures:{
   participants:[participant],proposals:[proposal,expiredProposal],
   options:[
    {id:"00000000-0000-4000-8000-000000000702",proposal_id:proposal.id,label:"Opción de fixture",description:null,sort_order:0},
    {id:"00000000-0000-4000-8000-000000000712",proposal_id:expiredProposal.id,label:"Opción vencida",description:null,sort_order:0}
   ],
   votes:[],tallies:[],invites:[],
   roles:[{user_id:ownerId,role:"owner",assigned_by:ownerId,created_at:"2026-01-01T00:00:00Z"}],audit:[]
  }
 });
 await page.emulateMedia({reducedMotion:"reduce"});
 await page.setViewportSize({width:390,height:844});
 await seedSupabaseSession(page,{userId:ownerId,email:"owner-reduced-motion@example.test"});
 await page.goto("#admin",{waitUntil:"domcontentloaded"});
 await expect(page.getByRole("heading",{name:"Resumen general"})).toBeVisible({timeout:15000});

 const nav=page.getByRole("navigation",{name:"Navegación administrativa"});
 const proposals=nav.getByRole("button",{name:"Propuestas"});
 const artwork=proposals.locator(".pps-admin-nav-art");
 const read=locator=>locator.evaluate(node=>{
  const style=getComputedStyle(node);
  return {
   properties:style.transitionProperty.split(",").map(value=>value.trim()),
   durationsMs:style.transitionDuration.split(",").map(value=>{
    const duration=Number.parseFloat(value);
    return value.trim().endsWith("ms")?duration:duration*1000;
   }),
   transform:style.transform
  };
 });
 const initial=await read(proposals);
 expect(initial.properties).toEqual(expect.arrayContaining(["background-color","border-color","color","opacity"]));
 expect(initial.durationsMs.length).toBeGreaterThan(0);
 expect(initial.durationsMs.every(duration=>Math.abs(duration-120)<0.01)).toBe(true);
 expect(initial.transform).toBe("none");
 const iconState=await read(artwork);
 expect(iconState.properties).toContain("color");
 expect(iconState.durationsMs.length).toBeGreaterThan(0);
 expect(iconState.durationsMs.every(duration=>Math.abs(duration-120)<0.01)).toBe(true);
 expect(iconState.transform).toBe("none");
 await proposals.hover();
 expect((await read(proposals)).transform).toBe("none");
 expect((await read(artwork)).transform).toBe("none");
 expect(mock.requests.every(request=>request.intercepted)).toBe(true);
});
