#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { chromium } from "@playwright/test";
import { resetCanvasSampleStats } from "./canvas-sample-stats.mjs";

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
    function installCanvasInstrumentation(){
      const proto=window.CanvasRenderingContext2D?.prototype;
      const names=["clearRect","fillRect","beginPath","moveTo","lineTo","arc","stroke","fill","createRadialGradient","createLinearGradient","setTransform"];
      const stats={frames:[],methodCalls:0,methodMs:0,rafIntervals:[],longTasks:[],longAnimationFrames:[],canvasRafCallbackMs:[],insideRafCallback:false,currentRafHasCanvas:false,current:null,lastRaf:0,sampleStartedAt:performance.now()};
      window.__ppsCanvasStats={
        reset(){
          window.__ppsResetCanvasSampleStats(stats,performance.now());
        },
        snapshot(){
          const frames=stats.frames.slice();
          if(stats.current) frames.push({...stats.current,apiMs:stats.current.apiMs});
          const inSample=(item)=>item.startTime>=stats.sampleStartedAt;
          const sampleFrames=frames.filter(inSample);
          const animatedFrames=sampleFrames.filter(item=>item.insideRafCallback);
          const staticFrames=sampleFrames.filter(item=>!item.insideRafCallback);
          const sorted=sampleFrames.map(item=>item.apiMs).sort((a,b)=>a-b);
          const quantile=(arr,q)=>arr.length?arr[Math.min(arr.length-1,Math.floor((arr.length-1)*q))]:0;
          const raf=stats.rafIntervals.slice().sort((a,b)=>a-b);
          const canvasRaf=stats.canvasRafCallbackMs.filter(inSample).map(item=>item.durationMs).sort((a,b)=>a-b);
          const longTasks=stats.longTasks.filter(inSample);
          const longAnimationFrames=stats.longAnimationFrames.filter(inSample);
          return {
            sampleStartedAtMs:Number(stats.sampleStartedAt.toFixed(2)),
            canvasDrawCount:sampleFrames.length,
            canvasAnimationFrameDrawCount:animatedFrames.length,
            canvasStaticRedrawCount:staticFrames.length,
            drawEvents:sampleFrames.slice(-40),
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
            longTaskCount:longTasks.length,
            longTasks,
            longestLongTaskMs:Number(Math.max(0,...longTasks.map(item=>item.durationMs)).toFixed(2)),
            longAnimationFrameSupported:typeof PerformanceObserver!=="undefined" && (PerformanceObserver.supportedEntryTypes||[]).includes("long-animation-frame"),
            longAnimationFrameCount:longAnimationFrames.length,
            longAnimationFrames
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
          if(stats.currentRafHasCanvas) stats.canvasRafCallbackMs.push({startTime:started,durationMs:performance.now()-started});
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
              if(name==="clearRect"&&!stats.current) stats.current={
                apiMs:0,
                methodCalls:0,
                startTime:performance.now(),
                insideRafCallback:stats.insideRafCallback,
                callStack:(new Error().stack||"").split("\\n").slice(2,7)
              };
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
      const longTaskObserver=window.PerformanceObserver&&new PerformanceObserver(list=>{
        for(const entry of list.getEntries()){
          stats.longTasks.push({
            startTime:Number(entry.startTime.toFixed(2)),
            durationMs:Number(entry.duration.toFixed(2)),
            attribution:(entry.attribution||[]).map(item=>({
              containerType:item.containerType||null,
              containerName:item.containerName||null,
              containerId:item.containerId||null,
              containerSrc:item.containerSrc||null
            }))
          });
        }
      });
      try{longTaskObserver?.observe({type:"longtask",buffered:true});}catch{}
      const longAnimationFrameObserver=window.PerformanceObserver&&new PerformanceObserver(list=>{
        for(const entry of list.getEntries()){
          stats.longAnimationFrames.push({
            startTime:Number(entry.startTime.toFixed(2)),
            durationMs:Number(entry.duration.toFixed(2)),
            blockingDurationMs:Number((entry.blockingDuration||0).toFixed(2)),
            renderStartMs:Number((entry.renderStart||0).toFixed(2)),
            styleAndLayoutStartMs:Number((entry.styleAndLayoutStart||0).toFixed(2)),
            scripts:(entry.scripts||[]).map(script=>({
              invoker:script.invoker||null,
              invokerType:script.invokerType||null,
              sourceURL:script.sourceURL||null,
              sourceFunctionName:script.sourceFunctionName||null,
              sourceCharPosition:script.sourceCharPosition??null,
              durationMs:Number((script.duration||0).toFixed(2)),
              executionStartMs:Number((script.executionStart||0).toFixed(2)),
              forcedStyleAndLayoutDurationMs:Number((script.forcedStyleAndLayoutDuration||0).toFixed(2))
            }))
          });
        }
      });
      try{
        if((PerformanceObserver.supportedEntryTypes||[]).includes("long-animation-frame")){
          longAnimationFrameObserver?.observe({type:"long-animation-frame",buffered:true});
        }
      }catch{}
      const tick=time=>{
        if(stats.lastRaf) stats.rafIntervals.push(time-stats.lastRaf);
        stats.lastRaf=time;
        requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    }
    const canvasInstrumentation = `window.__ppsResetCanvasSampleStats = (${resetCanvasSampleStats.toString()});\n(${installCanvasInstrumentation.toString()})();`;
    await page.addInitScript(canvasInstrumentation);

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
    const diagnostics=[];
    if(active.canvasRafCallbackP95Ms>16.7) lifecycleIssues.push("The hero canvas rAF callback exceeded the 16.7ms 60Hz frame-budget review threshold.");
    else if(active.canvasRafCallbackP95Ms>8) lifecycleIssues.push("The hero canvas rAF callback exceeded the 8ms 120Hz frame-budget review threshold.");
    if(reduced.canvasAnimationFrameDrawCount>0) lifecycleIssues.push("Canvas animation frames continued while reduced motion was enabled and the hero remained visible.");
    if(resumed.canvasAnimationFrameDrawCount<1) lifecycleIssues.push("Canvas animation did not resume after reduced motion was disabled.");
    if(!offscreenProof.outsideViewport) lifecycleIssues.push("The benchmark could not move the hero fully outside the viewport; the offscreen lifecycle sample is inconclusive.");
    else if(offscreen.canvasAnimationFrameDrawCount>0) lifecycleIssues.push("Canvas animation frames continued after the hero was proven outside the viewport.");
    if(errors.length) lifecycleIssues.push("Browser page errors occurred during the benchmark.");
    if(p95>8) lifecycleIssues.push("Canvas 2D API time exceeded the 8ms 120Hz frame-budget review threshold.");
    if(active.longTaskCount>0){
      const attributedScripts=active.longAnimationFrames.flatMap(frame=>frame.scripts||[]);
      const canvasScripts=attributedScripts.filter(script=>/AnimatedBackdrop|hero-canvas|draw/i.test([script.invoker,script.sourceURL,script.sourceFunctionName].filter(Boolean).join(" ")));
      if(canvasScripts.length){
        diagnostics.push({kind:"canvas-attributed-long-animation-frame",count:canvasScripts.length,scripts:canvasScripts.slice(0,20)});
      }else{
        diagnostics.push({
          kind:"main-thread-long-task-not-attributed-to-canvas",
          longTaskCount:active.longTaskCount,
          longestLongTaskMs:active.longestLongTaskMs,
          longAnimationFrameSupported:active.longAnimationFrameSupported,
          note:active.longAnimationFrameSupported
            ?"Long Animation Frame script attribution did not identify AnimatedBackdrop/hero-canvas/draw; do not charge these tasks to Canvas."
            :"This Chromium build does not expose Long Animation Frame attribution; source remains unconfirmed."
        });
      }
    }
    if(reduced.canvasStaticRedrawCount>0){
      diagnostics.push({kind:"static-redraw-during-reduced-motion",count:reduced.canvasStaticRedrawCount,drawEvents:reduced.drawEvents});
    }
    if(offscreen.canvasStaticRedrawCount>0){
      diagnostics.push({kind:"static-redraw-while-offscreen",count:offscreen.canvasStaticRedrawCount,drawEvents:offscreen.drawEvents});
    }
    const assessment=lifecycleIssues.length?"review":"within-observed-budget";
    const result={
      viewport,
      cpu_throttle_rate:4,
      sample_ms:sampleMs,
      canvas_size:canvasSize,
      active:{...active,drawsPerSecond:activeRate},
      reduced_motion:{
        animationFrameDrawsWhileHeroVisible:reduced.canvasAnimationFrameDrawCount,
        staticRedrawsAfterPreferenceSettled:reduced.canvasStaticRedrawCount,
        drawEvents:reduced.drawEvents,
        expected:"0 animation-frame draws after the static preference-change paint; static redraws are reported separately"
      },
      resumed_motion:{
        animationFrameDrawsAfterPreferenceRestored:resumed.canvasAnimationFrameDrawCount,
        expected:"greater than zero while hero remains visible"
      },
      offscreen:{
        preparation:offscreenPreparation,
        proof:offscreenProof,
        animationFrameDrawsDuringSample:offscreen.canvasAnimationFrameDrawCount,
        staticRedrawsDuringSample:offscreen.canvasStaticRedrawCount,
        drawEvents:offscreen.drawEvents,
        expected:"0 animation-frame draws only after hero is proven outside viewport"
      },
      diagnostics,
      assessment,
      lifecycleIssues,
      pageErrors:errors
    };
    results.push(result);
    await fs.promises.writeFile(path.join(outDir,viewport.name+".json"),JSON.stringify(result,null,2)+"\n");
    console.log("P.P.S CANVAS "+viewport.name+": "+activeRate+" draws/s; API p95="+p95+"ms; canvas rAF p95="+canvasRafP95+"ms; reduced RAF="+reduced.canvasAnimationFrameDrawCount+" / static="+reduced.canvasStaticRedrawCount+"; resumed RAF="+resumed.canvasAnimationFrameDrawCount+"; offscreen RAF="+offscreen.canvasAnimationFrameDrawCount+" (proven="+offscreenProof.outsideViewport+"); "+assessment);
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
  caveat:"Measures synchronous Canvas 2D API time, per-draw call stacks, requestAnimationFrame callback duration, Long Task and Long Animation Frame entries (including script attribution when Chromium supports it), and lifecycle suspension in Chromium with 4x CPU throttling. A long task is not attributed to Canvas unless its Long Animation Frame scripts identify the canvas drawing path. Static redraws are separated from animation-frame draws. This is not a physical-device GPU/power benchmark.",
  viewports:results,
  status:flagged?"review":"measured",
  recommendation:flagged?"Review only the lifecycle/per-frame findings above; main-thread long tasks without canvas-script attribution are not evidence against the hero scene. Retain the scene until a targeted change demonstrates improvement.":"No measured Canvas API or callback signal currently justifies removing the hero animation. Confirm on a low-end physical phone before release."
};
await fs.promises.writeFile(path.join(outDir,"report.json"),JSON.stringify(summary,null,2)+"\n");
