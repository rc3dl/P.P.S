#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { chromium } from "@playwright/test";

const baseUrl=process.env.PPS_PREVIEW_URL || "http://127.0.0.1:4173/P.P.S/";
const outDir=path.resolve("artifacts/skills-audit/pps-canvas-benchmark");
fs.mkdirSync(outDir,{recursive:true});
const viewports=[
  {name:"mobile-390",width:390,height:844},
  {name:"tablet-768",width:768,height:1024},
  {name:"desktop-1440",width:1440,height:900}
];
const sampleMs=5000;
const browser=await chromium.launch({headless:true});
const results=[];
try {
  for (const viewport of viewports) {
    const page=await browser.newPage({viewport:{width:viewport.width,height:viewport.height},deviceScaleFactor:viewport.width<=430?3:1.5});
    const errors=[];
    page.on("pageerror",error=>errors.push(error.message));
    const cdp=await page.context().newCDPSession(page);
    await cdp.send("Emulation.setCPUThrottlingRate",{rate:4});
    await page.addInitScript(() => {
      const proto=window.CanvasRenderingContext2D?.prototype;
      const names=["clearRect","fillRect","beginPath","moveTo","lineTo","arc","stroke","fill","createRadialGradient","createLinearGradient","setTransform"];
      const stats={frames:[],methodCalls:0,methodMs:0,rafIntervals:[],longTasks:[],canvasRafCallbackMs:[],insideRafCallback:false,currentRafHasCanvas:false,current:null,lastRaf:0};
      window.__ppsCanvasStats={
        reset(){stats.frames=[];stats.methodCalls=0;stats.methodMs=0;stats.rafIntervals=[];stats.longTasks=[];stats.canvasRafCallbackMs=[];stats.current=null;},
        snapshot(){
          const frames=stats.frames.slice();
          if(stats.current) frames.push({...stats.current,apiMs:stats.current.apiMs});
          const sorted=frames.map(item=>item.apiMs).sort((a,b)=>a-b);
          const quantile=(arr,q)=>arr.length?arr[Math.min(arr.length-1,Math.floor((arr.length-1)*q))]:0;
          const raf=stats.rafIntervals.slice().sort((a,b)=>a-b);
          const canvasRaf=stats.canvasRafCallbackMs.slice().sort((a,b)=>a-b);
          return {
            canvasDrawCount:frames.length,
            canvasMethods:stats.methodCalls,
            canvasApiTotalMs:Number(stats.methodMs.toFixed(3)),
            canvasApiP50Ms:Number(quantile(sorted,.50).toFixed(3)),
            canvasApiP95Ms:Number(quantile(sorted,.95).toFixed(3)),
            canvasApiMaxMs:Number((sorted.at(-1)||0).toFixed(3)),
            rafSamples:raf.length,
            rafIntervalP50Ms:Number(quantile(raf,.50).toFixed(2)),
            rafIntervalP95Ms:Number(quantile(raf,.95).toFixed(2)),
            canvasRafCallbackSamples:canvasRaf.length,
            canvasRafCallbackP50Ms:Number(quantile(canvasRaf,.50).toFixed(2)),
            canvasRafCallbackP95Ms:Number(quantile(canvasRaf,.95).toFixed(2)),
            canvasRafCallbackMaxMs:Number((canvasRaf.at(-1)||0).toFixed(2)),
            longTasks:stats.longTasks.length,
            longestLongTaskMs:Number(Math.max(0,...stats.longTasks).toFixed(2))
          };
        }
      };
      const nativeRequestAnimationFrame=window.requestAnimationFrame.bind(window);
      window.requestAnimationFrame=callback=>nativeRequestAnimationFrame(time=>{
        const started=performance.now();
        const wasInside=stats.insideRafCallback;
        stats.insideRafCallback=true;
        stats.currentRafHasCanvas=false;
        try{return callback(time);}
        finally{
          if(stats.currentRafHasCanvas) stats.canvasRafCallbackMs.push(performance.now()-started);
          stats.insideRafCallback=wasInside;
          stats.currentRafHasCanvas=false;
        }
      });
      if(proto&&!proto.__ppsCanvasInstrumented){
        Object.defineProperty(proto,"__ppsCanvasInstrumented",{value:true,configurable:false});
        for(const name of names){
          const original=proto[name];
          if(typeof original!=="function") continue;
          Object.defineProperty(proto,name,{
            configurable:true,
            writable:true,
            value:function(...args){
              const tracked=this.canvas?.classList?.contains("hero-canvas");
              if(!tracked) return original.apply(this,args);
              if(stats.insideRafCallback) stats.currentRafHasCanvas=true;
              if(name==="clearRect"&&stats.current){
                stats.frames.push(stats.current);
                stats.current=null;
              }
              if(name==="clearRect"&&!stats.current) stats.current={apiMs:0,methodCalls:0};
              const start=performance.now();
              try{return original.apply(this,args);}
              finally{
                const elapsed=performance.now()-start;
                if(stats.current){stats.current.apiMs+=elapsed;stats.current.methodCalls+=1;}
                stats.methodMs+=elapsed;
                stats.methodCalls+=1;
              }
            }
          });
        }
      }
      const perfObserver=window.PerformanceObserver&&new PerformanceObserver(list=>{
        for(const entry of list.getEntries()) stats.longTasks.push(entry.duration);
      });
      try{perfObserver?.observe({type:"longtask",buffered:true});}catch{}
      const tick=time=>{
        if(stats.lastRaf) stats.rafIntervals.push(time-stats.lastRaf);
        stats.lastRaf=time;
        requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    });

    await page.goto(baseUrl,{waitUntil:"domcontentloaded",timeout:45000});
    await page.locator(".pps-welcome-loader").waitFor({state:"hidden",timeout:10000}).catch(()=>{});
    const canvas=page.locator(".canyon-hero canvas.hero-canvas");
    await canvas.waitFor({state:"attached",timeout:20000});
    await page.waitForTimeout(1200);
    const canvasSize=await canvas.evaluate(node=>({cssWidth:node.getBoundingClientRect().width,cssHeight:node.getBoundingClientRect().height,pixelWidth:node.width,pixelHeight:node.height,dpr:window.devicePixelRatio}));
    await page.evaluate(()=>window.__ppsCanvasStats.reset());
    await page.waitForTimeout(sampleMs);
    const active=await page.evaluate(()=>window.__ppsCanvasStats.snapshot());
    const activeRate=Number((active.canvasDrawCount/(sampleMs/1000)).toFixed(2));

    // Verify reduced motion while the hero remains visible, independently of
    // IntersectionObserver suspension.
    await page.emulateMedia({reducedMotion:"reduce"});
    await page.waitForTimeout(150);
    await page.evaluate(()=>window.__ppsCanvasStats.reset());
    await page.waitForTimeout(1500);
    const reduced=await page.evaluate(()=>window.__ppsCanvasStats.snapshot());

    // Restore the normal preference and prove that visible animation resumes.
    await page.emulateMedia({reducedMotion:"no-preference"});
    await page.waitForTimeout(150);
    await page.evaluate(()=>window.__ppsCanvasStats.reset());
    await page.waitForTimeout(250);
    const resumed=await page.evaluate(()=>window.__ppsCanvasStats.snapshot());

    // Give the document enough inert height to put the entire hero outside the
    // viewport. This spacer exists only in the benchmark page, not in the app.
    const offscreenPreparation=await page.evaluate(()=>{
      const hero=document.querySelector(".canyon-hero");
      if(!hero) return {outsideViewport:false,reason:"hero-not-found"};
      const before=hero.getBoundingClientRect();
      const targetScroll=window.scrollY+before.bottom+24;
      const requiredHeight=targetScroll+window.innerHeight+2;
      const missingHeight=Math.max(1,requiredHeight-document.documentElement.scrollHeight);
      const spacer=document.createElement("div");
      spacer.dataset.ppsCanvasBenchmarkSpacer="true";
      spacer.setAttribute("aria-hidden","true");
      spacer.style.cssText="height:"+missingHeight+"px;width:1px;visibility:hidden;pointer-events:none;";
      document.body.appendChild(spacer);
      window.scrollTo({top:targetScroll,behavior:"instant"});
      const after=hero.getBoundingClientRect();
      return {
        outsideViewport:after.bottom<=0||after.top>=window.innerHeight,
        heroTop:Number(after.top.toFixed(1)),
        heroBottom:Number(after.bottom.toFixed(1)),
        viewportHeight:window.innerHeight,
        spacerHeight:missingHeight
      };
    });
    await page.waitForTimeout(900);
    const offscreenProof=await page.evaluate(()=>{
      const hero=document.querySelector(".canyon-hero");
      if(!hero) return {outsideViewport:false,reason:"hero-not-found"};
      const rect=hero.getBoundingClientRect();
      return {
        outsideViewport:rect.bottom<=0||rect.top>=window.innerHeight,
        heroTop:Number(rect.top.toFixed(1)),
        heroBottom:Number(rect.bottom.toFixed(1)),
        viewportHeight:window.innerHeight
      };
    });
    await page.evaluate(()=>window.__ppsCanvasStats.reset());
    await page.waitForTimeout(1500);
    const offscreen=await page.evaluate(()=>window.__ppsCanvasStats.snapshot());

    const p95=active.canvasApiP95Ms;
    const canvasRafP95=active.canvasRafCallbackP95Ms;
    const lifecycleIssues=[];
    if(activeRate<10) lifecycleIssues.push("The visible hero did not sustain the expected canvas draw cadence.");
    if(reduced.canvasDrawCount>1) lifecycleIssues.push("Canvas drawing continued while reduced motion was enabled with the hero visible.");
    if(resumed.canvasDrawCount<1) lifecycleIssues.push("Canvas drawing did not resume after reduced motion was disabled.");
    if(!offscreenProof.outsideViewport) lifecycleIssues.push("The benchmark could not move the hero fully outside the viewport; the offscreen lifecycle sample is inconclusive.");
    else if(offscreen.canvasDrawCount>1) lifecycleIssues.push("Canvas drawing continued after the hero was proven outside the viewport.");
    if(errors.length) lifecycleIssues.push("Browser page errors occurred during the benchmark.");
    if(p95>10) lifecycleIssues.push("Canvas 2D API time exceeded the 10ms p95 review threshold.");
    if(canvasRafP95>50) lifecycleIssues.push("The hero canvas rAF callback exceeded the 50ms p95 review threshold.");
    if(active.longestLongTaskMs>50) lifecycleIssues.push("A browser main-thread long task exceeded 50ms; compare the canvas rAF callback metrics before attributing it to the canvas.");
    const assessment=lifecycleIssues.length?"review":"within-observed-budget";
    const result={
      viewport,
      cpu_throttle_rate:4,
      sample_ms:sampleMs,
      canvas_size:canvasSize,
      active:{...active,drawsPerSecond:activeRate},
      reduced_motion:{drawsWhileHeroVisible:reduced.canvasDrawCount,expected:"0 after the static initial paint"},
      resumed_motion:{drawsAfterPreferenceRestored:resumed.canvasDrawCount,expected:"greater than zero while hero remains visible"},
      offscreen:{preparation:offscreenPreparation,proof:offscreenProof,drawsDuringSample:offscreen.canvasDrawCount,expected:"0 only after hero is proven outside viewport"},
      assessment,
      lifecycleIssues,
      pageErrors:errors
    };
    results.push(result);
    await fs.promises.writeFile(path.join(outDir,viewport.name+".json"),JSON.stringify(result,null,2)+"\n");
    console.log("P.P.S CANVAS "+viewport.name+": "+activeRate+" draws/s; API p95="+p95+"ms; canvas rAF p95="+canvasRafP95+"ms; reduced="+reduced.canvasDrawCount+"; resumed="+resumed.canvasDrawCount+"; offscreen="+offscreen.canvasDrawCount+" (proven="+offscreenProof.outsideViewport+"); "+assessment);
    await page.close();
  }
} finally {
  await browser.close();
}
const flagged=results.filter(item=>item.assessment==="review").length;
const summary={
  schema:1,
  project:"rc3dl/P.P.S",
  probe:"hero-canvas-performance-benchmark",
  generated_at:new Date().toISOString(),
  caveat:"Measures synchronous Canvas 2D API time, frame cadence, long tasks and lifecycle suspension in Chromium with 4x CPU throttling. It is not a physical-device GPU/power benchmark.",
  viewports:results,
  status:flagged?"review":"measured",
  recommendation:flagged?"Review canvas work before optimizing; retain the scene until a targeted change demonstrates improvement.":"No measured CPU/API signal currently justifies removing the hero animation. Confirm on a low-end physical phone before release."
};
await fs.promises.writeFile(path.join(outDir,"report.json"),JSON.stringify(summary,null,2)+"\n");
