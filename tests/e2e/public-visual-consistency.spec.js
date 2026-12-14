import {test,expect} from "@playwright/test";
import {mockSupabase} from "./helpers/mock-supabase.js";
import {readFileSync} from "node:fs";

const VISUAL_REGISTRY=JSON.parse(readFileSync(new URL("../../.github/quality/visual-surface-registry.json",import.meta.url),"utf8"));

test("Votaciones and Resultados share the public hero and active navigation system",async({page},testInfo)=>{
 const mock=await mockSupabase(page,{});
 const pageErrors=[];page.on("pageerror",error=>pageErrors.push(error.message));

 for(const viewport of [...VISUAL_REGISTRY.reference_viewports,...VISUAL_REGISTRY.stress_viewports]){
  const {width,height}=viewport;
  await page.setViewportSize({width,height});
  await page.goto("#votaciones",{waitUntil:"domcontentloaded"});
  const votingHero=page.locator(".pps-public-page-hero.pps-voting-page-hero");
  await expect(votingHero).toBeVisible({timeout:15000});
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


test("home and public category illustrations keep distinct motion and fully respect reduced motion",async({page},testInfo)=>{
 const mock=await mockSupabase(page);
 await page.emulateMedia({reducedMotion:"no-preference"});
 await page.goto("#inicio",{waitUntil:"domcontentloaded"});
 await expect(page.locator(".public-hub-card")).toHaveCount(3);
 const normal=await page.locator(".public-hub-art").evaluateAll(nodes=>nodes.map(node=>({
  before:getComputedStyle(node,"::before").animationName,
  after:getComputedStyle(node,"::after").animationName,
  children:[...node.querySelectorAll("*")].map(child=>getComputedStyle(child).animationName)
 })));
 expect(normal[0].before).toBe("hub-shirt-float");
 expect(normal[2].before).toBe("hub-orbit");
 expect(normal[0].before).not.toBe(normal[2].before);

 // The category-card sheen must move on the compositor rather than animate left.
 const firstCard=page.locator(".public-hub-card").first();
 const restingSheen=await firstCard.evaluate(node=>{
  const style=getComputedStyle(node,"::after");
  return {
   left:style.left,
   transform:style.transform,
   transitionProperties:style.transitionProperty.split(",").map(value=>value.trim()),
   width:node.getBoundingClientRect().width
  };
 });
 expect(restingSheen.transitionProperties).toContain("transform");
 expect(restingSheen.transitionProperties).not.toContain("left");
 await firstCard.hover();
 await expect.poll(async()=>firstCard.evaluate(node=>{
  const style=getComputedStyle(node,"::after");
  return new DOMMatrixReadOnly(style.transform).m41;
 })).toBeGreaterThan(restingSheen.width*1.8);
 const movedSheen=await firstCard.evaluate(node=>{
  const style=getComputedStyle(node,"::after");
  return {
   left:style.left,
   translationX:new DOMMatrixReadOnly(style.transform).m41,
   width:node.getBoundingClientRect().width
  };
 });
 expect(movedSheen.left).toBe(restingSheen.left);
 expect(movedSheen.translationX).toBeGreaterThan(movedSheen.width*1.8);

 await page.emulateMedia({reducedMotion:"reduce"});
 const reduced=await page.locator(".public-hub-art").evaluateAll(nodes=>nodes.flatMap(node=>{
  const elements=[node,...node.querySelectorAll("*")].map(element=>getComputedStyle(element));
  const pseudo=["::before","::after"].map(name=>getComputedStyle(node,name));
  return [...elements,...pseudo].map(style=>({animation:style.animationName,durations:style.transitionDuration}));
 }));
 expect(reduced.every(item=>item.animation==="none"&&item.durations.split(",").every(value=>parseFloat(value)===0))).toBe(true);
 const cardTransitions=await page.locator(".public-hub-card").evaluateAll(nodes=>nodes.map(node=>getComputedStyle(node).transitionDuration.split(",").every(value=>parseFloat(value)===0)));
 expect(cardTransitions.every(Boolean)).toBe(true);
 const reducedSheens=await page.locator(".public-hub-card").evaluateAll(nodes=>nodes.map(node=>getComputedStyle(node,"::after").display));
 expect(reducedSheens.every(value=>value==="none")).toBe(true);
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
