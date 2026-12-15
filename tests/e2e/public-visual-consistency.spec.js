import {test,expect} from "@playwright/test";
import {mockSupabase} from "./helpers/mock-supabase.js";
import {readFileSync} from "node:fs";

const VISUAL_REGISTRY=JSON.parse(readFileSync(new URL("../../.github/quality/visual-surface-registry.json",import.meta.url),"utf8"));

test("Votaciones and Resultados share the public hero and active navigation system",async({page},testInfo)=>{
 const mock=await mockSupabase(page,{});
 await page.emulateMedia({reducedMotion:"no-preference"});
 const pageErrors=[];page.on("pageerror",error=>pageErrors.push(error.message));

 for(const viewport of [...VISUAL_REGISTRY.reference_viewports,...VISUAL_REGISTRY.stress_viewports]){
  const {width,height}=viewport;
  await page.setViewportSize({width,height});
  await page.goto("#votaciones",{waitUntil:"domcontentloaded"});
  const votingHero=page.locator(".pps-public-page-hero.pps-voting-page-hero");
  await expect(votingHero).toBeVisible({timeout:15000});
  const decorativeRing=votingHero.locator(".pps-public-hero-art-ring");
  await expect(decorativeRing).toBeVisible();
  expect(await decorativeRing.evaluate(node=>getComputedStyle(node).animationName)).toBe("none");
  const votingNav=page.getByRole("navigation",{name:"Navegación principal"});
  await expect(votingNav.getByRole("button",{name:"Votaciones"})).toHaveAttribute("aria-current","page");
  const votingStyle=await votingHero.evaluate(element=>{
   const rect=element.getBoundingClientRect();
   const style=getComputedStyle(element);
   const navRect=document.querySelector(".public-page-nav")?.getBoundingClientRect(); const headingRect=element.querySelector("h1").getBoundingClientRect(); const paragraphRect=element.querySelector("p").getBoundingClientRect(); return {width:rect.width,left:rect.left,right:rect.right,heroTop:rect.top,navTop:navRect?.top??-999,navBottom:navRect?.bottom??-999,headingLeft:headingRect.left,headingRight:headingRect.right,paragraphLeft:paragraphRect.left,paragraphRight:paragraphRect.right,radius:style.borderRadius,padding:style.padding,marginBottom:style.marginBottom,fontSize:getComputedStyle(element.querySelector("h1")).fontSize,lineHeight:getComputedStyle(element.querySelector("h1")).lineHeight,paragraphFontSize:getComputedStyle(element.querySelector("p")).fontSize,paragraphLineHeight:getComputedStyle(element.querySelector("p")).lineHeight};
  });
  expect(votingStyle.headingLeft).toBeGreaterThanOrEqual(votingStyle.left-1);
  expect(votingStyle.headingRight).toBeLessThanOrEqual(votingStyle.right+1);
  expect(votingStyle.paragraphLeft).toBeGreaterThanOrEqual(votingStyle.left-1);
  expect(votingStyle.paragraphRight).toBeLessThanOrEqual(votingStyle.right+1);
  expect(votingStyle.left).toBeGreaterThanOrEqual(-1);
  expect(votingStyle.right).toBeLessThanOrEqual(width+1);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
  if(width===390||width===1440||width===1920) await page.screenshot({path:testInfo.outputPath("votaciones-"+width+".png"),fullPage:true});

  await page.goto("#resultados",{waitUntil:"domcontentloaded"});
  const resultsHero=page.locator(".pps-public-page-hero.pps-results-hero");
  await expect(resultsHero).toBeVisible({timeout:15000});
  await expect(page.getByRole("heading",{name:/Resultados publicados/})).toBeVisible();
  await expect(page.locator(".pps-results-banner")).toHaveCount(0);
  const resultsNav=page.getByRole("navigation",{name:"Navegación principal"});
  await expect(resultsNav.getByRole("button",{name:"Resultados"})).toHaveAttribute("aria-current","page");
  const resultsStyle=await resultsHero.evaluate(element=>{
   const rect=element.getBoundingClientRect();
   const style=getComputedStyle(element);
   const navRect=document.querySelector(".public-page-nav")?.getBoundingClientRect(); const headingRect=element.querySelector("h1").getBoundingClientRect(); const paragraphRect=element.querySelector("p").getBoundingClientRect(); return {width:rect.width,left:rect.left,right:rect.right,heroTop:rect.top,navTop:navRect?.top??-999,navBottom:navRect?.bottom??-999,headingLeft:headingRect.left,headingRight:headingRect.right,paragraphLeft:paragraphRect.left,paragraphRight:paragraphRect.right,radius:style.borderRadius,padding:style.padding,marginBottom:style.marginBottom,fontSize:getComputedStyle(element.querySelector("h1")).fontSize,lineHeight:getComputedStyle(element.querySelector("h1")).lineHeight,paragraphFontSize:getComputedStyle(element.querySelector("p")).fontSize,paragraphLineHeight:getComputedStyle(element.querySelector("p")).lineHeight};
  });
  expect(resultsStyle.width).toBe(votingStyle.width);
  expect(resultsStyle.headingLeft).toBeGreaterThanOrEqual(resultsStyle.left-1);
  expect(resultsStyle.headingRight).toBeLessThanOrEqual(resultsStyle.right+1);
  expect(resultsStyle.paragraphLeft).toBeGreaterThanOrEqual(resultsStyle.left-1);
  expect(resultsStyle.paragraphRight).toBeLessThanOrEqual(resultsStyle.right+1);
  expect(resultsStyle.navTop).toBe(votingStyle.navTop);
  expect(resultsStyle.navBottom).toBe(votingStyle.navBottom);
  expect(resultsStyle.heroTop).toBe(votingStyle.heroTop);
  expect(resultsStyle.marginBottom).toBe(votingStyle.marginBottom);
  expect(resultsStyle.left).toBeGreaterThanOrEqual(-1);
  expect(resultsStyle.right).toBeLessThanOrEqual(width+1);
  expect(resultsStyle.radius).toBe(votingStyle.radius);
  expect(resultsStyle.padding).toBe(votingStyle.padding);
  expect(resultsStyle.fontSize).toBe(votingStyle.fontSize);
  expect(resultsStyle.lineHeight).toBe(votingStyle.lineHeight);
  expect(resultsStyle.paragraphFontSize).toBe(votingStyle.paragraphFontSize);
  expect(resultsStyle.paragraphLineHeight).toBe(votingStyle.paragraphLineHeight);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
  if(width===390||width===1366) await page.screenshot({path:testInfo.outputPath("resultados-"+width+".png"),fullPage:true});
 }
 expect(pageErrors).toEqual([]);
 expect(mock.requests.every(request=>request.intercepted)).toBe(true);
});


test("category empty states reuse the matching detailed artwork",async({page})=>{
 const mock=await mockSupabase(page,{});
 await page.goto("#votaciones",{waitUntil:"domcontentloaded"});
 const categoryNav=page.locator(".pps-category-jump");
 await expect(categoryNav).toBeVisible({timeout:15000});
 await categoryNav.locator("button").nth(1).click();
 await expect(page.locator(".pps-category-empty .pps-category-art-nombre")).toBeVisible();
 await categoryNav.locator("button").nth(2).click();
 await expect(page.locator(".pps-category-empty .pps-category-art-libre")).toBeVisible();

 await page.goto("#resultados",{waitUntil:"domcontentloaded"});
 const resultsCategoryNav=page.locator(".pps-category-jump");
 await expect(resultsCategoryNav).toBeVisible({timeout:15000});
 await expect(page.locator(".pps-category-empty .pps-category-art-prenda")).toBeVisible({timeout:15000});
 await resultsCategoryNav.locator("button").nth(1).click();
 await expect(page.locator(".pps-category-empty .pps-category-art-nombre")).toBeVisible();
 await resultsCategoryNav.locator("button").nth(2).click();
 await expect(page.locator(".pps-category-empty .pps-category-art-libre")).toBeVisible();
 expect(mock.requests.every(request=>request.intercepted)).toBe(true);
});


test("home and public category illustrations stay static, keep disabled sheen, and fully respect reduced motion",async({page},testInfo)=>{
 const mock=await mockSupabase(page);
 await page.emulateMedia({reducedMotion:"no-preference"});
 await page.goto("#inicio",{waitUntil:"domcontentloaded"});
 await expect(page.locator(".public-hub-card")).toHaveCount(3);
 const normal=await page.locator(".public-hub-art").evaluateAll(nodes=>nodes.map(node=>({
  before:getComputedStyle(node,"::before").animationName,
  after:getComputedStyle(node,"::after").animationName,
  children:[...node.querySelectorAll("*")].map(child=>getComputedStyle(child).animationName)
 })));
 const activeAnimations=normal.flatMap((art,index)=>[
  {index,layer:"before",name:art.before},
  {index,layer:"after",name:art.after},
  ...art.children.map((name,childIndex)=>({index,layer:"child-"+childIndex,name}))
 ]).filter(item=>item.name!=="none");
 expect(activeAnimations).toEqual([]);

 const cards=page.locator(".public-hub-card");
 const readSheen=card=>card.evaluate(node=>{
  const style=getComputedStyle(node,"::after");
  return {display:style.display,left:style.left,transform:style.transform,transitionDuration:style.transitionDuration};
 });
 const normalSheens=await cards.evaluateAll(nodes=>nodes.map(node=>{
  const style=getComputedStyle(node,"::after");
  return {display:style.display,left:style.left,transform:style.transform,transitionDuration:style.transitionDuration};
 }));
 expect(normalSheens).toHaveLength(3);
 expect(normalSheens.every(item=>item.display==="none")).toBe(true);
 for(let index=0;index<3;index++){
  const card=cards.nth(index);
  await card.hover();
  expect(await readSheen(card),"card "+index+" disabled sheen stays disabled on hover").toEqual(normalSheens[index]);
 }
 await page.screenshot({path:testInfo.outputPath("home-category-art-normal-motion-sheen-disabled.png"),fullPage:true});
 await page.mouse.move(0,0);

 await page.emulateMedia({reducedMotion:"reduce"});
 const reduced=await page.locator(".public-hub-art").evaluateAll(nodes=>nodes.flatMap(node=>{
  const elements=[node,...node.querySelectorAll("*")].map(element=>getComputedStyle(element));
  const pseudo=["::before","::after"].map(name=>getComputedStyle(node,name));
  return [...elements,...pseudo].map(style=>({animation:style.animationName,durations:style.transitionDuration}));
 }));
 expect(reduced.every(item=>item.animation==="none"&&item.durations.split(",").every(value=>parseFloat(value)===0))).toBe(true);
 const cardTransitions=await page.locator(".public-hub-card").evaluateAll(nodes=>nodes.map(node=>getComputedStyle(node).transitionDuration.split(",").every(value=>parseFloat(value)===0)));
 expect(cardTransitions.every(Boolean)).toBe(true);
 const reducedSheens=await cards.evaluateAll(nodes=>nodes.map(node=>{
  const style=getComputedStyle(node,"::after");
  return {display:style.display,left:style.left,transform:style.transform,transitionDuration:style.transitionDuration};
 }));
 expect(reducedSheens).toEqual(normalSheens);
 await page.screenshot({path:testInfo.outputPath("home-category-art-reduced-motion.png"),fullPage:true});

 await page.goto("#votaciones",{waitUntil:"domcontentloaded"});
 await page.locator(".pps-category-art").first().waitFor({state:"visible",timeout:10000});
 const publicCategoryMotion=await page.locator(".pps-category-art").evaluateAll(nodes=>nodes.flatMap(node=>[
  {animation:getComputedStyle(node).animationName,durations:getComputedStyle(node).transitionDuration},
  ...[...node.querySelectorAll("*")].map(child=>({animation:getComputedStyle(child).animationName,durations:getComputedStyle(child).transitionDuration}))
 ]));
 expect(publicCategoryMotion.length).toBeGreaterThan(0);
 expect(publicCategoryMotion.every(item=>item.animation==="none"&&item.durations.split(",").every(value=>parseFloat(value)===0))).toBe(true);
 expect(mock.requests.every(request=>request.intercepted)).toBe(true);
});


test("cold voting navigation keeps category geometry mounted while proposal data is delayed",async({page})=>{
  const proposal={
    id:"00000000-0000-4000-8000-000000000701",
    title:"Propuesta de vestuario sintética",
    description:"Contenido de prueba válido para comprobar la estabilidad de carga.",
    category:"prenda",image_url:null,status:"open",starts_at:null,ends_at:null,
    results_published:false,created_by:"00000000-0000-4000-8000-000000000901",
    created_at:"2026-01-04T12:00:00Z",updated_at:"2026-01-04T12:00:00Z"
  };
  const option={
    id:"00000000-0000-4000-8000-000000000702",
    proposal_id:proposal.id,label:"Diseño azul y dorado",description:"",
    sort_order:0
  };
  const mock=await mockSupabase(page,{
    publicProposalSuccessDelayMs:900,
    fixtures:{proposals:[proposal],options:[option]}
  });
  await page.addInitScript(()=>{
    window.__ppsLayoutShifts=[];
    try{
      new PerformanceObserver(list=>{
        for(const entry of list.getEntries()){
          if(!entry.hadRecentInput) window.__ppsLayoutShifts.push({value:entry.value,time:entry.startTime});
        }
      }).observe({type:"layout-shift",buffered:true});
    }catch{}
  });
  await page.setViewportSize({width:390,height:844});
  await page.goto("#votaciones/prenda",{waitUntil:"domcontentloaded"});

  const categoryNav=page.locator(".pps-category-jump");
  const categoryStack=page.locator(".public-category-stack");
  const categorySection=page.locator(".public-category-section[data-category='prenda']");
  await expect(categoryNav).toBeVisible();
  await expect(categoryStack).toBeVisible();
  await expect(categorySection).toBeVisible();
  await expect(categoryNav.locator("button").first().locator("small")).toHaveText("Cargando…");
  await expect(categorySection.getByRole("status")).toHaveText("Cargando propuestas…");

  const before=await page.evaluate(()=>{
    const rect=selector=>{
      const value=document.querySelector(selector).getBoundingClientRect();
      return {x:value.x,y:value.y,width:value.width,height:value.height};
    };
    return {nav:rect(".pps-category-jump"),stack:rect(".public-category-stack"),heading:rect(".public-category-heading")};
  });
  await expect(page.getByRole("heading",{name:proposal.title})).toBeVisible({timeout:12000});
  await expect(categoryNav.locator("button").first().locator("small")).toHaveText("1 propuesta");
  const after=await page.evaluate(()=>{
    const rect=selector=>{
      const value=document.querySelector(selector).getBoundingClientRect();
      return {x:value.x,y:value.y,width:value.width,height:value.height};
    };
    return {nav:rect(".pps-category-jump"),stack:rect(".public-category-stack"),heading:rect(".public-category-heading")};
  });
  expect(Math.abs(after.nav.y-before.nav.y),"category navigation must not move after data resolves").toBeLessThan(1);
  expect(Math.abs(after.stack.y-before.stack.y),"category section must not be inserted below the loading panel").toBeLessThan(1);
  expect(Math.abs(after.heading.y-before.heading.y),"category heading must keep its initial position").toBeLessThan(1);
  await page.waitForTimeout(500);
  const cls=await page.evaluate(()=>{
    const sessions=[];
    for(const entry of (window.__ppsLayoutShifts||[]).slice().sort((a,b)=>a.time-b.time)){
      let current=sessions[sessions.length-1];
      if(!current||entry.time-current.startTime>5000||entry.time-current.lastTime>1000){
        current={startTime:entry.time,lastTime:entry.time,value:0};sessions.push(current);
      }
      current.value+=entry.value;current.lastTime=entry.time;
    }
    return Math.max(0,...sessions.map(session=>session.value));
  });
  expect(cls,"cold voting CLS should stay below the review threshold: "+cls).toBeLessThan(0.1);
  expect(mock.publicProposalSuccessRequests).toBe(1);
  expect(mock.requests.every(request=>request.intercepted)).toBe(true);
});

test("garment proposals keep the same image frame in voting and published results", async ({ page }, testInfo) => {
  const title = "Fixture · propuesta de vestuario sin imagen";
  const description = "La misma propuesta sintética conserva su presentación entre etapas.";
  const openId = "00000000-0000-4000-8000-000000000731";
  const publishedId = "00000000-0000-4000-8000-000000000732";
  const openOptionId = "00000000-0000-4000-8000-000000000741";
  const publishedOptionId = "00000000-0000-4000-8000-000000000742";
  const openProposal = {
    id: openId, title, description, category: "prenda", image_url: null,
    status: "open", starts_at: null, ends_at: null, results_published: false,
    created_by: "00000000-0000-4000-8000-000000000901",
    created_at: "2026-01-04T12:00:00Z", updated_at: "2026-01-04T12:00:00Z",
  };
  const publishedProposal = { ...openProposal, id: publishedId, status: "closed", results_published: true };
  const options = [
    { id: openOptionId, proposal_id: openId, label: "Opción abierta", description: "", sort_order: 0 },
    { id: publishedOptionId, proposal_id: publishedId, label: "Opción publicada", description: "", sort_order: 0 },
  ];
  const mock = await mockSupabase(page, {
    fixtures: {
      proposals: [openProposal, publishedProposal],
      options,
      tallies: [{ proposal_id: publishedId, option_id: publishedOptionId, vote_count: 9 }],
    },
  });

  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("#votaciones/prenda", { waitUntil: "domcontentloaded" });
  const votingCard = page.locator(".public-proposal-card").filter({ hasText: title });
  await expect(votingCard).toBeVisible();
  const votingFrame = votingCard.locator(".public-proposal-image");
  await expect(votingFrame.locator(".public-proposal-image-empty")).toBeVisible();
  const votingHeight = await votingFrame.evaluate(element => element.getBoundingClientRect().height);
  await page.screenshot({ path: testInfo.outputPath("garment-voting-no-image-mobile-390.png"), fullPage: true });

  await page.goto("#resultados/prenda", { waitUntil: "domcontentloaded" });
  const resultsCard = page.locator(".public-proposal-card").filter({ hasText: title });
  await expect(resultsCard).toBeVisible();
  const resultsFrame = resultsCard.locator(".public-proposal-image");
  await expect(resultsFrame.locator(".public-proposal-image-empty")).toBeVisible();
  const resultsHeight = await resultsFrame.evaluate(element => element.getBoundingClientRect().height);
  await page.screenshot({ path: testInfo.outputPath("garment-results-no-image-mobile-390.png"), fullPage: true });

  expect(resultsHeight, "published card must preserve the voting image-frame height").toBe(votingHeight);
  expect(await votingFrame.locator(".public-proposal-image-empty").getAttribute("aria-label"))
    .toBe(await resultsFrame.locator(".public-proposal-image-empty").getAttribute("aria-label"));
  expect(mock.requests.every(request => request.intercepted)).toBe(true);
});
