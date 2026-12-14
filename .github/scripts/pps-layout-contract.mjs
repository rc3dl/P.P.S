#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { chromium } from "@playwright/test";

const baseUrl = process.env.PPS_PREVIEW_URL || "http://127.0.0.1:4173/P.P.S/";
const outDir = path.resolve("artifacts/skills-audit/pps-layout-contract");
fs.mkdirSync(outDir, {recursive:true});

const viewports = [
  {name:"desktop-1440",width:1440,height:900},
  {name:"desktop-1024",width:1024,height:768},
  {name:"tablet-768",width:768,height:1024},
  {name:"mobile-430",width:430,height:900},
  {name:"mobile-390",width:390,height:844},
  {name:"mobile-360",width:360,height:800},
  {name:"mobile-320",width:320,height:640}
];

const browser = await chromium.launch({headless:true});
const results = [];
try {
  for (const viewport of viewports) {
    const page = await browser.newPage({viewport:{width:viewport.width,height:viewport.height},deviceScaleFactor:1});
    const pageErrors = [];
    page.on("pageerror", error => pageErrors.push(error.message));
    await page.goto(baseUrl,{waitUntil:"domcontentloaded",timeout:45000});
    await page.locator(".pps-welcome-loader").waitFor({state:"hidden",timeout:10000}).catch(()=>{});
    await page.locator(".canyon-hero").waitFor({state:"attached",timeout:20000});
    await page.evaluate(() => document.fonts.ready.then(() => true));
    await page.waitForTimeout(250);

    const metrics = await page.evaluate(() => {
      const rect = element => {
        if (!element) return null;
        const r = element.getBoundingClientRect();
        return {x:r.left,y:r.top,right:r.right,bottom:r.bottom,width:r.width,height:r.height};
      };
      const visible = element => {
        const r = element.getBoundingClientRect();
        const style = getComputedStyle(element);
        return r.width > 0 && r.height > 0 && style.display !== "none" && style.visibility !== "hidden";
      };
      const scrollWidth = document.documentElement.scrollWidth;
      const width = window.innerWidth;
      const selectors = {
        hero:".canyon-hero",
        layout:".canyon-layout",
        title:".canyon-left .canyon-pitch h1",
        accessCard:".canyon-auth-card",
        publicSection:".public-hub-section",
        publicGrid:".public-hub-grid"
      };
      const bounds = Object.fromEntries(Object.entries(selectors).map(([key,selector])=>[key,rect(document.querySelector(selector))]));
      const horizontalOutliers = [];
      for (const [key,value] of Object.entries(bounds)) {
        if (value && (value.x < -1 || value.right > width + 1)) horizontalOutliers.push({element:key,...value});
      }
      const title = document.querySelector(selectors.title);
      const card = document.querySelector(selectors.accessCard);
      let heroColumnsOverlap = false;
      if (title && card && visible(title) && visible(card)) {
        const a=title.getBoundingClientRect(), b=card.getBoundingClientRect();
        heroColumnsOverlap = a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
      }
      const cardNodes = [...document.querySelectorAll(".public-hub-card")].filter(visible);
      const cardRects = cardNodes.map(node=>rect(node));
      let cardRowsAligned = true;
      if (width <= 600 && cardRects.length > 1) {
        cardRowsAligned = cardRects.every(item => Math.abs(item.x-cardRects[0].x)<=3 && Math.abs(item.right-cardRects[0].right)<=3);
      }
      const clippedText = [];
      for (const node of document.querySelectorAll(".canyon-hero h1,.canyon-hero h2,.public-hub-section h2,.public-hub-copy strong")) {
        if (!visible(node)) continue;
        const style=getComputedStyle(node);
        if (style.lineClamp && style.lineClamp !== "none") continue;
        const r=rect(node);
        if (node.scrollWidth > node.clientWidth + 2 && style.overflowX !== "visible") {
          clippedText.push({text:(node.textContent||"").trim().slice(0,80),selector:node.tagName.toLowerCase()+"."+String(node.className||"").replace(/\s+/g,"."),axis:"horizontal",scroll:node.scrollWidth,client:node.clientWidth,rect:r});
        }
        if (node.scrollHeight > node.clientHeight + 3 && style.overflowY !== "visible") {
          clippedText.push({text:(node.textContent||"").trim().slice(0,80),selector:node.tagName.toLowerCase()+"."+String(node.className||"").replace(/\s+/g,"."),axis:"vertical",scroll:node.scrollHeight,client:node.clientHeight,rect:r});
        }
      }
      const canvas=document.querySelector(".canyon-hero canvas.hero-canvas");
      return {
        language:document.documentElement.lang,
        frameworkRoot:Boolean(document.querySelector("#root .app-shell")),
        hasMain:Boolean(document.querySelector("main#main-content")),
        hasHero:Boolean(document.querySelector(selectors.hero)),
        hasHeroGrid:Boolean(document.querySelector(selectors.layout)),
        viewportWidth:width,
        documentWidth:scrollWidth,
        horizontalOverflow:scrollWidth > width + 1,
        bounds,
        horizontalOutliers,
        heroColumnsOverlap,
        publicCards:cardRects.length,
        publicCardRects:cardRects,
        cardRowsAligned,
        clippedText,
        canvas:canvas ? {present:true,cssBounds:rect(canvas),pixelWidth:canvas.width,pixelHeight:canvas.height} : {present:false}
      };
    });

    const issues=[];
    if (!metrics.frameworkRoot) issues.push("React app shell #root .app-shell is missing");
    if (!metrics.hasMain || !metrics.hasHero || !metrics.hasHeroGrid) issues.push("Expected P.P.S home landmarks are missing");
    if (metrics.horizontalOverflow) issues.push("Document width exceeds the viewport");
    if (metrics.horizontalOutliers.length) issues.push("Key hero content extends beyond the viewport");
    if (viewport.width >= 900 && metrics.heroColumnsOverlap) issues.push("Hero title overlaps the access card");
    if (!metrics.cardRowsAligned) issues.push("Mobile category card outer edges are not aligned");
    if (metrics.clippedText.length) issues.push("Important heading/card text is clipped");
    if (pageErrors.length) issues.push("Browser page errors were recorded");

    const result={viewport,status:issues.length?"failed":"passed",metrics,issues,pageErrors};
    results.push(result);
    await page.screenshot({path:path.join(outDir,viewport.name+".png"),fullPage:false});
    await fsSyncWrite(path.join(outDir,viewport.name+".json"),JSON.stringify(result,null,2)+"\n");
    console.log("P.P.S LAYOUT "+viewport.name+": "+result.status+"; overflow="+metrics.horizontalOverflow+"; clipped="+metrics.clippedText.length+"; issues="+issues.length);
    await page.close();
  }
} finally {
  await browser.close();
}
const failed=results.filter(item=>item.status==="failed").length;
const summary={
  schema:1,
  project:"rc3dl/P.P.S",
  probe:"pps-native-layout-contract",
  method:"Measure the real React DOM and its own grid. No fake .wrap, no DOM injection, no viewport-height section requirement.",
  base_url:baseUrl,
  generated_at:new Date().toISOString(),
  viewports:results,
  status:failed?"failed":"passed",
  totals:{viewports:results.length,passed:results.length-failed,failed}
};
await fsSyncWrite(path.join(outDir,"report.json"),JSON.stringify(summary,null,2)+"\n");
if (failed) process.exitCode=1;

async function fsSyncWrite(file,value) {
  const {writeFile} = await import("node:fs/promises");
  await writeFile(file,value,"utf8");
}
