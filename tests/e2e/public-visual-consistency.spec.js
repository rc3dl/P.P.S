import {test,expect} from "@playwright/test";
import {mockSupabase} from "./helpers/mock-supabase.js";
import {readFileSync} from "node:fs";

const VISUAL_REGISTRY=JSON.parse(readFileSync(new URL("../../.github/quality/visual-surface-registry.json",import.meta.url),"utf8"));

test("Votaciones and Resultados share the public hero and active navigation system",async({page},testInfo)=>{
 const mock=await mockSupabase(page,{});
 const settlePageEntry=async()=>page.locator(".page-transition").evaluate(async node=>Promise.all(node.getAnimations().map(animation=>animation.finished.catch(()=>{}))));
 await page.emulateMedia({reducedMotion:"no-preference"});
 const pageErrors=[];page.on("pageerror",error=>pageErrors.push(error.message));

 for(const viewport of [...VISUAL_REGISTRY.reference_viewports,...VISUAL_REGISTRY.stress_viewports]){
  const {width,height}=viewport;
  await page.setViewportSize({width,height});
  await page.goto("#votaciones",{waitUntil:"domcontentloaded"});
  await settlePageEntry();
  await page.evaluate(()=>document.fonts.ready);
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
  await settlePageEntry();
  await page.evaluate(()=>document.fonts.ready);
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
  expect(resultsStyle.navTop).toBeCloseTo(votingStyle.navTop,2);
  expect(resultsStyle.navBottom).toBeCloseTo(votingStyle.navBottom,2);
  expect(resultsStyle.heroTop).toBeCloseTo(votingStyle.heroTop,2);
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
 await expect(page.locator(".pps-welcome-loader")).toHaveClass(/is-hidden/,{timeout:3000});
 const welcomeOrbitStates=await page.locator(".pps-welcome-orbit").evaluateAll(nodes=>nodes.map(node=>getComputedStyle(node).animationPlayState));
 expect(welcomeOrbitStates).toEqual(["paused","paused"]);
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
 const cardFeedback=await page.locator(".public-hub-card").evaluateAll(nodes=>nodes.map(node=>{
  const style=getComputedStyle(node);
  const durationsMs=style.transitionDuration.split(",").map(value=>{
   const duration=parseFloat(value);
   return value.trim().endsWith("ms")?duration:duration*1000;
  });
  return {
   properties:style.transitionProperty.split(",").map(value=>value.trim()),
   durationsMs,
   transform:style.transform
  };
 }));
 expect(cardFeedback.every(item=>
  item.transform==="none" &&
  item.properties.includes("background-color") &&
  item.properties.includes("color") &&
  item.durationsMs.length>0 &&
  item.durationsMs.every(duration=>Math.abs(duration-120)<0.01)
 )).toBe(true);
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

test("garment proposals preserve photo and empty-frame geometry between voting and published results", async ({ page }, testInfo) => {
  const owner = "00000000-0000-4000-8000-000000000901";
  const imageUrl = "data:image/svg+xml," + encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 100"><rect width="160" height="100" fill="#F4E11B"/><path d="M28 20h104v60H28z" fill="#1A2A8A"/></svg>'
  );
  const proposals = [
    {
      id: "00000000-0000-4000-8000-000000000731",
      title: "Propuesta ilustrada de vestuario",
      description: "La fotografía debe mantenerse entre etapas.",
      category: "prenda", image_url: imageUrl, status: "open",
      starts_at: null, ends_at: null, results_published: false,
      created_by: owner, created_at: "2026-12-14T12:00:00Z", updated_at: "2026-12-14T12:00:00Z",
    },
    {
      id: "00000000-0000-4000-8000-000000000732",
      title: "Propuesta de vestuario sin imagen",
      description: "El estado vacío debe conservar su marco.",
      category: "prenda", image_url: null, status: "open",
      starts_at: null, ends_at: null, results_published: false,
      created_by: owner, created_at: "2026-12-14T12:01:00Z", updated_at: "2026-12-14T12:01:00Z",
    },
  ];
  const options = proposals.map((proposal, index) => ({
    id: "00000000-0000-4000-8000-00000000074" + (index + 1),
    proposal_id: proposal.id,
    label: "Opción " + (index + 1),
    description: "",
    sort_order: 0,
  }));
  const mock = await mockSupabase(page, {
    fixtures: {
      proposals,
      options,
      tallies: options.map((option, index) => ({
        proposal_id: option.proposal_id,
        option_id: option.id,
        vote_count: index === 0 ? 9 : 4,
      })),
    },
  });

  const viewports = [
    { name: "mobile-320", width: 320, height: 640 },
    { name: "mobile-390", width: 390, height: 844 },
    { name: "tablet-768", width: 768, height: 1024 },
    { name: "desktop-1440", width: 1440, height: 900 },
  ];
  const readFrame = async (title, hasImage) => {
    const card = page.locator(".public-proposal-card").filter({ hasText: title });
    await expect(card).toBeVisible();
    const frame = card.locator(".public-proposal-image");
    if (hasImage) {
      const image = frame.locator("img");
      await expect(image).toHaveAttribute("src", imageUrl);
      await expect.poll(() => image.evaluate(node => node.complete && node.naturalWidth > 0)).toBe(true);
    } else {
      await expect(frame.locator(".public-proposal-image-empty")).toBeVisible();
    }
    return frame.evaluate(element => {
      const rect = element.getBoundingClientRect();
      const style = getComputedStyle(element);
      const image = element.querySelector("img");
      return {
        width: Number(rect.width.toFixed(2)),
        height: Number(rect.height.toFixed(2)),
        borderRadius: style.borderRadius,
        backgroundColor: style.backgroundColor,
        objectFit: image ? getComputedStyle(image).objectFit : null,
        objectPosition: image ? getComputedStyle(image).objectPosition : null,
        placeholderLabel: element.querySelector(".public-proposal-image-empty")?.getAttribute("aria-label") || null,
      };
    });
  };

  for (const viewport of viewports) {
    await page.setViewportSize({ width: viewport.width, height: viewport.height });
    mock.data.proposals = proposals;
    await page.goto("#votaciones/prenda", { waitUntil: "domcontentloaded" });
    await expect(page.locator(".public-proposal-card")).toHaveCount(2);
    await page.evaluate(() => document.fonts.ready);
    const votingImage = await readFrame(proposals[0].title, true);
    const votingEmpty = await readFrame(proposals[1].title, false);

    if (viewport.width === 390 || viewport.width === 1440) {
      await page.screenshot({
        path: testInfo.outputPath("voting-prenda-continuity-" + viewport.width + ".png"),
        fullPage: true,
      });
    }

    mock.data.proposals = proposals.map(proposal => ({
      ...proposal,
      status: "closed",
      results_published: true,
    }));
    await page.goto("#resultados/prenda", { waitUntil: "domcontentloaded" });
    await expect(page.locator(".public-proposal-card")).toHaveCount(2);
    await page.evaluate(() => document.fonts.ready);
    const resultsImage = await readFrame(proposals[0].title, true);
    const resultsEmpty = await readFrame(proposals[1].title, false);

    expect(resultsImage).toEqual(votingImage);
    expect(resultsEmpty).toEqual(votingEmpty);
    expect(await page.evaluate(() => document.documentElement.scrollWidth))
      .toBeLessThanOrEqual(viewport.width + 1);

    if (viewport.width === 390 || viewport.width === 1440) {
      await page.screenshot({
        path: testInfo.outputPath("results-prenda-continuity-" + viewport.width + ".png"),
        fullPage: true,
      });
    }
  }

  expect(mock.requests.every(request => request.intercepted)).toBe(true);
});


test("category artwork avoids repeated promotion badges and category changes stay coordinated",async({page},testInfo)=>{
 const mock=await mockSupabase(page,{});
 const settle=async locator=>locator.evaluate(async node=>Promise.all(node.getAnimations().map(animation=>animation.finished.catch(()=>{}))));
 for(const viewport of [{width:390,height:844},{width:1440,height:900}]){
  await page.setViewportSize(viewport);
  await page.goto("#inicio",{waitUntil:"domcontentloaded"});
  await expect(page.locator(".public-hub-card")).toHaveCount(3);
  await expect(page.locator(".brand-mark i")).toHaveCount(0);
  await expect(page.locator(".pps-category-art-index")).toHaveCount(0);
  await expect(page.locator(".pps-category-art-nombre .pps-art-monogram").first()).toHaveText("N");
  await expect(page.locator(".pps-category-art-nombre .pps-art-number")).toHaveCount(0);
  const communityMark=page.locator(".canyon-quote-mark svg");
  await expect(communityMark).toHaveCount(1);
  if(viewport.width>760) await expect(communityMark).toBeVisible();
  else await expect(communityMark).toBeHidden();
  expect(await page.locator(".canyon-quote-mark").innerText()).toBe("");
  await expect(page.locator(".pps-welcome-loader")).toHaveClass(/is-hidden/,{timeout:2500});
  await page.screenshot({path:testInfo.outputPath("home-category-identity-"+viewport.width+".png"),fullPage:true});
  await page.goto("#votaciones/prenda",{waitUntil:"domcontentloaded"});
  const votingHero=page.locator(".pps-public-page-hero.pps-voting-page-hero");
  await expect(votingHero).toBeVisible();
  await expect(votingHero).toHaveCount(1);
  await settle(votingHero);
  expect(await page.locator(".public-list-page").evaluate(node=>getComputedStyle(node,"::after").content)).not.toContain("27");
  const numberStyle=await votingHero.locator(".pps-public-page-hero-art>strong").evaluate(node=>{const style=getComputedStyle(node);return {border:style.borderTopWidth,background:style.backgroundColor,fontSize:parseFloat(style.fontSize)}});
  expect(numberStyle.border).toBe("0px");expect(numberStyle.background).toBe("rgba(0, 0, 0, 0)");expect(numberStyle.fontSize).toBeGreaterThan(45);
  const categoryNav=page.getByRole("navigation",{name:"Saltar a una categoría"});
  await expect(categoryNav).toBeVisible();
  await categoryNav.getByRole("button",{name:/Nombres/}).click();
  await categoryNav.getByRole("button",{name:/Ideas libres/}).click();
  await expect(page).toHaveURL(/#votaciones\/libre$/);
  await expect(votingHero.locator("h1")).toContainText("ideas libres");
  await expect(categoryNav.locator('button[aria-pressed="true"]')).toContainText("Ideas libres");
  await settle(votingHero);await settle(page.locator("#category-libre"));
  expect(await votingHero.locator(".pps-public-page-hero-copy").evaluate(node=>getComputedStyle(node).animationName)).toBe("pps-category-arrive");
  expect(await votingHero.locator(".pps-public-page-hero-art").evaluate(node=>getComputedStyle(node).animationName)).toBe("pps-category-arrive");
  expect(await page.locator("#category-libre").evaluate(node=>getComputedStyle(node).animationName)).toBe("pps-category-fade");
  await page.screenshot({path:testInfo.outputPath("voting-category-libre-"+viewport.width+".png"),fullPage:true});
  await page.goto("#resultados/prenda",{waitUntil:"domcontentloaded"});
  const resultsHero=page.locator(".pps-public-page-hero.pps-results-hero");
  await expect(resultsHero).toBeVisible();
  await expect(resultsHero).toHaveCount(1);
  await settle(resultsHero);
  await expect(resultsHero.locator(".pps-results-hero-number>strong")).toHaveText("27");
  expect(await page.locator(".public-results-page").evaluate(node=>getComputedStyle(node,"::after").content)).not.toContain("27");
  const resultsNav=page.getByRole("navigation",{name:"Saltar a una categoría"});
  await expect(resultsNav).toBeVisible();
  await resultsNav.getByRole("button",{name:/Ideas libres/}).click();
  await resultsNav.getByRole("button",{name:/Nombres/}).click();
  await expect(page).toHaveURL(/#resultados\/nombre$/);
  await expect(resultsHero.locator(".pps-public-step")).toContainText("IDENTIDAD");
  await settle(resultsHero);await settle(page.locator("#results-category-nombre"));
  expect(await resultsHero.locator(".pps-public-page-hero-copy").evaluate(node=>getComputedStyle(node).animationName)).toBe("pps-category-arrive");
  expect(await page.locator("#results-category-nombre").evaluate(node=>getComputedStyle(node).animationName)).toBe("pps-category-fade");
  await page.screenshot({path:testInfo.outputPath("results-category-nombre-"+viewport.width+".png"),fullPage:true});
 }
 await page.emulateMedia({reducedMotion:"reduce"});
 await page.getByRole("navigation",{name:"Saltar a una categoría"}).getByRole("button",{name:/Ideas libres/}).click();
 const reducedDuration=await page.locator(".pps-results-hero-copy").evaluate(node=>parseFloat(getComputedStyle(node).animationDuration)*1000);
 expect(reducedDuration).toBeLessThanOrEqual(.1);
 expect(mock.requests.every(request=>request.intercepted)).toBe(true);
});


test("mobile home title stays centered and keeps the campaign year in its second line",async({page})=>{
 const mock=await mockSupabase(page,{});
 for(const width of [320,360,390,430]){
  await page.setViewportSize({width,height:844});
  await page.goto("#inicio",{waitUntil:"domcontentloaded"});
  await expect(page.locator(".pps-welcome-loader")).toHaveClass(/is-hidden/,{timeout:10000});
  await page.evaluate(()=>document.fonts.ready);
  const title=page.locator(".canyon-pitch h1");
  await expect(title).toBeVisible({timeout:15000});
  const geometry=await title.evaluate(node=>{
   const rect=node.getBoundingClientRect();
   return {
    centerDelta:Math.abs((rect.left+rect.width/2)-window.innerWidth/2),
    textAlign:getComputedStyle(node).textAlign,
    campaignLineCount:node.querySelector("span").getClientRects().length
   };
  });
  expect(geometry.centerDelta,"home title remains centered at "+width+"px").toBeLessThanOrEqual(1);
  expect(geometry.textAlign).toBe("center");
  expect(geometry.campaignLineCount,"the campaign year remains joined to the second title line at "+width+"px").toBe(1);
 }
 expect(mock.requests.every(request=>request.intercepted)).toBe(true);
});
