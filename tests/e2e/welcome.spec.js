import {test,expect} from "@playwright/test";
import {mockSupabase} from "./helpers/mock-supabase.js";

const BASE_URL=process.env.PPS_PREVIEW_URL||"http://127.0.0.1:4173/P.P.S/";

test("La insignia de Promoción aparece una vez durante la bienvenida y no regresa",async({browser})=>{
  const page=await browser.newPage({viewport:{width:390,height:844}});
  const errors=[];
  page.on("pageerror",error=>errors.push(error.message));
  await mockSupabase(page);
  await page.goto(BASE_URL+"#inicio",{waitUntil:"domcontentloaded"});

  const loader=page.locator(".pps-welcome-loader");
  const emblem=loader.locator('img[src$="Insignia-promocion-2027.png"]');
  await expect(loader).toHaveClass(/is-visible/);
  await expect(emblem).toHaveCount(1);
  await expect.poll(()=>emblem.evaluate(image=>image.naturalWidth)).toBeGreaterThan(0);
  await expect(loader).toHaveClass(/is-hidden/,{timeout:3000});
  await expect(loader).not.toBeVisible();

  for(const destination of ["#votaciones/prenda","#votaciones/nombre","#votaciones/libre","#resultados/prenda","#resultados/nombre","#resultados/libre","#admin"]){
    await page.goto(BASE_URL+destination,{waitUntil:"domcontentloaded"});
    await expect(loader).toHaveClass(/is-hidden/);
    await expect(loader).not.toBeVisible();
    const category=destination.split("/")[1];
    if(destination.startsWith("#votaciones/")){
      await expect(page.locator(".public-category-section")).toHaveCount(1);
      await expect(page.locator(".public-category-section")).toHaveAttribute("data-category",category);
    }
    if(destination.startsWith("#resultados/")){
      await expect(page.locator(".pps-results-active-category")).toHaveCount(1);
      await expect(page.locator(".pps-results-active-category")).toHaveAttribute("data-category",category);
    }
  }

  const usage=await page.evaluate(()=>({
    emblemImages:document.querySelectorAll('img[src$="Insignia-promocion-2027.png"]').length,
    headerImages:document.querySelectorAll('header img[src$="Insignia-promocion-2027.png"]').length,
    faviconLinks:[...document.querySelectorAll('link[rel~="icon"]')].some(link=>link.href.includes("insignia-promocion-2027"))
  }));
  expect(usage).toEqual({emblemImages:1,headerImages:0,faviconLinks:false});
  expect(errors).toEqual([]);
  await page.close();
});

test("La bienvenida respeta prefers-reduced-motion y se cierra sin espera larga",async({browser})=>{
  const page=await browser.newPage({viewport:{width:390,height:844}});
  await page.emulateMedia({reducedMotion:"reduce"});
  await mockSupabase(page);
  await page.goto(BASE_URL+"#inicio",{waitUntil:"domcontentloaded"});
  const loader=page.locator(".pps-welcome-loader");
  await expect.poll(()=>page.evaluate(()=>window.matchMedia("(prefers-reduced-motion: reduce)").matches)).toBe(true);
  // Reduced motion skips the transient entrance state by design.
  await expect(loader).toHaveClass(/is-hidden/,{timeout:1800});
  await expect(loader).toHaveAttribute("aria-hidden","true");
  await expect(loader).not.toBeVisible();
  await page.waitForTimeout(100);
  await expect(loader).toHaveClass(/is-hidden/);
  await page.close();
});
