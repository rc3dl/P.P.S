import {test,expect} from "@playwright/test";
import {mockSupabase} from "./helpers/mock-supabase.js";

test("Votaciones and Resultados share the public hero and active navigation system",async({page},testInfo)=>{
 const mock=await mockSupabase(page,{});
 const pageErrors=[];page.on("pageerror",error=>pageErrors.push(error.message));

 for(const width of [320,360,390,430,768,1024,1366]){
  await page.setViewportSize({width,height:width<=430?844:900});
  await page.goto("#votaciones",{waitUntil:"domcontentloaded"});
  const votingHero=page.locator(".pps-public-page-hero.pps-voting-page-hero");
  await expect(votingHero).toBeVisible({timeout:15000});
  const votingNav=page.getByRole("navigation",{name:"Navegación principal"});
  await expect(votingNav.getByRole("button",{name:"Votaciones"})).toHaveAttribute("aria-current","page");
  const votingStyle=await votingHero.evaluate(element=>{
   const rect=element.getBoundingClientRect();
   const style=getComputedStyle(element);
   return {width:rect.width,right:rect.right,radius:style.borderRadius,padding:style.padding,fontSize:getComputedStyle(element.querySelector("h1")).fontSize};
  });
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);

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
   return {width:rect.width,right:rect.right,radius:style.borderRadius,padding:style.padding,fontSize:getComputedStyle(element.querySelector("h1")).fontSize};
  });
  expect(resultsStyle.width).toBeGreaterThan(0);
  expect(resultsStyle.right).toBeLessThanOrEqual(width+1);
  expect(resultsStyle.radius).toBe(votingStyle.radius);
  expect(resultsStyle.padding).toBe(votingStyle.padding);
  expect(resultsStyle.fontSize).toBe(votingStyle.fontSize);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
  if(width===390||width===1366) await page.screenshot({path:testInfo.outputPath(route+"-"+width+".png"),fullPage:true});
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
 await expect(page.locator(".pps-category-empty .pps-category-art-prenda")).toBeVisible({timeout:15000});
 expect(mock.requests.every(request=>request.intercepted)).toBe(true);
});
