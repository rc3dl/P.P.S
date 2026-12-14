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
      const stats={frames:[],methodCalls:0,methodMs:0,rafIntervals:[],longTasks:[],current:null,lastRaf:0};
      window.__ppsCanvasStats={
        reset(){stats.frames=[];stats.methodCalls=0;stats.methodMs=0;stats.rafIntervals=[];stats.longTasks=[];stats.current=null;},
        snapshot(){
          const frames=stats.frames.slice();
          if(stats.current) frames.push({...stats.current,apiMs:stats.current.apiMs});
          const sorted=frames.map(item=>item.apiMs).sort((a,b)=>a-b);
          const quantile=(arr,q)=>arr.length?arr[Math.min(arr.length-1,Math.floor((arr.length-1)*q))]:0;
          const raf=stats.rafIntervals.slice().sort((a,b)=>a-b);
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
            longTasks:stats.longTasks.length,
            longestLongTaskMs:Number(Math.max(0,...stats.longTasks).toFixed(2))
          };
        }
      };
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

    await page.evaluate(()=>window.scrollTo(0,document.documentElement.scrollHeight));
    await page.waitForTimeout(900);
    await page.evaluate(()=>window.__ppsCanvasStats.reset());
    await page.waitForTimeout(1500);
    const offscreen=await page.evaluate(()=>window.__ppsCanvasStats.snapshot());

    // The app listens to prefers-reduced-motion changes at runtime. Toggle it on
    // this page instead of reloading the entire SPA; allow the handler's one static
    // paint to finish, then measure that animation remains suspended.
    await page.emulateMedia({reducedMotion:"reduce"});
    await page.waitForTimeout(150);
    await page.evaluate(()=>window.__ppsCanvasStats.reset());
    await page.waitForTimeout(1500);
    const reduced=await page.evaluate(()=>window.__ppsCanvasStats.snapshot());

    const p95=active.canvasApiP95Ms;
    const lifecycleIssues=[];
    if(activeRate<10) lifecycleIssues.push("The visible hero did not sustain the expected canvas draw cadence.");
    if(offscreen.canvasDrawCount>1) lifecycleIssues.push("Canvas drawing continued after the hero left the viewport.");
    if(reduced.canvasDrawCount>1) lifecycleIssues.push("Canvas drawing continued while reduced motion was enabled.");
    if(errors.length) lifecycleIssues.push("Browser page errors occurred during the benchmark.");
    if(p95>10||active.longestLongTaskMs>50) lifecycleIssues.push("Canvas API time or long-task duration exceeded the review threshold.");
    const assessment=lifecycleIssues.length?"review":"within-observed-budget";
    const result={
      viewport,
      cpu_throttle_rate:4,
      sample_ms:sampleMs,
      canvas_size:canvasSize,
      active:{...active,drawsPerSecond:activeRate},
      offscreen:{drawsDuringSample:offscreen.canvasDrawCount,expected:"0 after observer settles"},
      reduced_motion:{drawsDuringSample:reduced.canvasDrawCount,expected:"0 after static initial paint"},
      assessment,
      lifecycleIssues,
      pageErrors:errors
    };
    results.push(result);
    await fs.promises.writeFile(path.join(outDir,viewport.name+".json"),JSON.stringify(result,null,2)+"\n");
    console.log("P.P.S CANVAS "+viewport.name+": "+activeRate+" draws/s; API p95="+p95+"ms; offscreen="+offscreen.canvasDrawCount+"; reduced="+reduced.canvasDrawCount+"; "+assessment);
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
