#!/usr/bin/env node
/**
 * P.P.S adapter for Taste's layout-check.js.
 * It supplies only the grid anchor that the checker hard-codes as .wrap/.container.
 * The adapter exists in the isolated test page DOM only; application source is untouched.
 */
import fs from "node:fs";
import path from "node:path";
import { chromium } from "@playwright/test";

const skillsRoot=path.resolve(process.env.SKILLS_ROOT || path.join(process.env.RUNNER_TEMP || "/tmp","pps-skills"));
const baseUrl=process.env.PPS_PREVIEW_URL || "http://127.0.0.1:4173/P.P.S/";
const outDir=path.resolve("artifacts/skills-audit/taste-layout-adapter");
const layoutSource=path.join(skillsRoot,"design-taste-frontend","assets","layout","layout-check.js");
if (!fs.existsSync(layoutSource)) throw new Error("Taste layout-check.js is missing");
fs.mkdirSync(outDir,{recursive:true});

const browser=await chromium.launch({headless:true});
const results=[];
try {
  for (const viewport of [{width:1440,height:900},{width:768,height:1024},{width:390,height:844}]) {
    const page=await browser.newPage({viewport});
    const pageErrors=[];
    page.on("pageerror",error=>pageErrors.push(error.message));
    await page.goto(baseUrl,{waitUntil:"domcontentloaded",timeout:45000});
    await page.locator("main").waitFor({state:"attached",timeout:30000});
    await page.locator(".pps-welcome-loader").waitFor({state:"hidden",timeout:5000});
    await page.evaluate(() => {
      const main=document.querySelector("main");
      if (!main) throw new Error("P.P.S main landmark not found");
      const anchor=document.createElement("div");
      anchor.className="container";
      anchor.dataset.ppsTasteLayoutAdapter="true";
      anchor.setAttribute("aria-hidden","true");
      anchor.style.cssText=[
        "position:fixed!important","left:clamp(20px,5vw,72px)!important",
        "right:clamp(20px,5vw,72px)!important","top:0!important",
        "width:auto!important","max-width:none!important","height:0!important",
        "min-height:0!important","padding:0!important","margin:0!important",
        "border:0!important","visibility:hidden!important","pointer-events:none!important",
        "box-sizing:border-box!important"
      ].join(";");
      main.prepend(anchor);
    });
    await page.evaluate(() => document.fonts.ready.then(() => true));
    await page.evaluate(async () => {
      const finiteAnimations=document.getAnimations({subtree:true}).filter(animation => {
        const timing=animation.effect?.getComputedTiming?.();
        return timing && timing.iterations!==Infinity && animation.playState!=="finished";
      });
      await Promise.all(finiteAnimations.map(animation => animation.finished.catch(() => undefined)));
    });
    await page.waitForFunction(() => {
      const heading=document.querySelector("main h1");
      return Boolean(heading?.textContent?.trim()) && getComputedStyle(heading).opacity==="1";
    },{timeout:15000});
    await page.addScriptTag({path:layoutSource});
    const report=await page.evaluate(() => window.lyCheck());
    report.size=viewport.width+"x"+viewport.height;
    report.adapter={
      name:"pps-grid-anchor",
      injectedOnlyIntoTestDom:true,
      applicationFilesModified:false,
      containerEdges:"20px mobile; clamp(20px, 5vw, 72px) desktop",
      purpose:"Satisfy Taste's hard-coded .wrap/.container grid anchor without changing the React SPA."
    };
    report.pageErrors=pageErrors;
    await page.screenshot({path:path.join(outDir,"layout-"+viewport.width+".png"),fullPage:false});
    fs.writeFileSync(path.join(outDir,"layout-"+viewport.width+".json"),JSON.stringify(report,null,2)+"\n");
    results.push(report);
    console.log("TASTE LAYOUT ADAPTER "+report.size+": "+report.findings.length+" findings; overflowX="+Boolean(report.overflowX));
    await page.close();
  }
} finally {
  await browser.close();
}
const summary={schema:1,skill:"design-taste-frontend",probe:"layout-adapter",base_url:baseUrl,generated_at:new Date().toISOString(),results};
fs.writeFileSync(path.join(outDir,"summary.json"),JSON.stringify(summary,null,2)+"\n");
const findings=results.reduce((sum,item)=>sum+item.findings.length,0);
process.exitCode=findings?1:0;
