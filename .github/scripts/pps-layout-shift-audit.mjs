#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "@playwright/test";
import { mockSupabase, seedSupabaseSession } from "../../tests/e2e/helpers/mock-supabase.js";

const root=process.cwd();
const outDir=path.resolve("artifacts/skills-audit/pps-layout-shift");
const screenshotDir=path.join(outDir,"screenshots");
const videoDir=path.join(outDir,"videos");
const baseUrl=process.env.PPS_PREVIEW_URL||"http://127.0.0.1:4173/P.P.S/";
const slowNetwork={offline:false,latency:562,downloadThroughput:180000,uploadThroughput:84375,connectionType:"cellular4g"};
const viewportCases=[{width:390,height:844},{width:1440,height:900}];
const cases=[
  {id:"guest-home",role:"guest",hash:"#inicio",viewports:[390,1440]},
  {id:"guest-voting",role:"guest",hash:"#votaciones/prenda",viewports:[390,1440]},
  {id:"guest-results",role:"guest",hash:"#resultados/prenda",viewports:[390,1440]},
  {id:"guest-admin-gateway",role:"guest",hash:"#admin",viewports:[390]},
  {id:"student-voting",role:"student",hash:"#votaciones/prenda",viewports:[390]},
  {id:"owner-results",role:"owner",hash:"#admin",viewports:[390,1440]}
];
const participant={
  id:"00000000-0000-4000-8000-000000000501",
  user_id:"00000000-0000-4000-8000-000000000601",
  email:"cls-student@example.test",first_name:"Ana",second_name:"María",
  last_name:"Pérez",second_last_name:"López",academic_year:"12°",
  group_name:"A",is_active:true,created_at:"2026-12-01T12:00:00Z"
};
const owner="00000000-0000-4000-8000-000000000901";
const proposal={
  id:"00000000-0000-4000-8000-000000000711",
  title:"Resultado de prueba CLS",
  description:"Resultado público sintético para medir carga y estabilidad.",
  category:"prenda",image_url:null,status:"closed",results_published:true,
  starts_at:"2026-12-01T00:00:00Z",ends_at:"2026-12-12T00:00:00Z",
  created_by:owner,created_at:"2026-12-01T12:00:00Z",updated_at:"2026-12-12T12:00:00Z"
};
const option={id:"00000000-0000-4000-8000-000000000712",proposal_id:proposal.id,label:"Opción sintética",description:null,sort_order:0};
const fixtures={
  proposals:[proposal],options:[option],
  tallies:[{proposal_id:proposal.id,option_id:option.id,vote_count:42}],
  participants:[participant],
  votes:[{id:"00000000-0000-4000-8000-000000000713",proposal_id:proposal.id,option_id:option.id,user_id:participant.user_id,status:"approved",comment:"Comentario sintético",created_at:"2026-12-10T12:00:00Z"}]
};

export function groupLayoutShiftEntries(entries){
  const eligible=(Array.isArray(entries)?entries:[])
    .filter(entry=>!entry?.hadRecentInput&&Number.isFinite(Number(entry?.value))&&Number(entry.value)>=0&&Number.isFinite(Number(entry?.time)))
    .map(entry=>({time:Number(entry.time),value:Number(entry.value)}))
    .sort((a,b)=>a.time-b.time);
  const sessions=[];
  for(const entry of eligible){
    let current=sessions[sessions.length-1];
    if(!current||entry.time-current.startTime>5000||entry.time-current.lastTime>1000){
      current={startTime:entry.time,lastTime:entry.time,value:0,count:0};
      sessions.push(current);
    }
    current.value+=entry.value;
    current.lastTime=entry.time;
    current.count+=1;
  }
  return sessions.map(session=>({...session,value:Number(session.value.toFixed(6))}));
}
export function summarizeLayoutShiftEntries(entries){
  const all=Array.isArray(entries)?entries:[];
  const sessions=groupLayoutShiftEntries(all);
  const max=sessions.reduce((best,item)=>item.value>best.value?item:best,{value:0,count:0,startTime:null,lastTime:null});
  return {
    cls:Number(max.value.toFixed(6)),sessionCount:sessions.length,sessions,
    observedShiftCount:all.length,
    excludedRecentInputCount:all.filter(entry=>entry?.hadRecentInput).length
  };
}

async function waitForStableSurface(page,scenario){
  if(scenario.id==="guest-home") await page.locator(".canyon-hero").waitFor({state:"visible",timeout:30000});
  if(scenario.id==="guest-voting"||scenario.id==="student-voting") await page.locator(".pps-voting-page-hero").waitFor({state:"visible",timeout:30000});
  if(scenario.id==="guest-results") await page.locator(".pps-results-hero").waitFor({state:"visible",timeout:30000});
  if(scenario.id==="guest-admin-gateway") await page.locator(".admin-access").waitFor({state:"visible",timeout:30000});
  if(scenario.id==="owner-results"){
    await page.locator(".pps-admin-shell").waitFor({state:"visible",timeout:30000});
    await page.getByRole("navigation",{name:"Navegación administrativa"}).getByRole("button",{name:"Votaciones y resultados"}).click();
    await page.getByRole("heading",{name:"Votaciones y resultados",level:1}).waitFor({state:"visible",timeout:15000});
  }
  await page.evaluate(()=>document.fonts.ready);
}
async function scrollThroughContent(page){
  await page.evaluate(async()=>{
    const height=document.documentElement.scrollHeight;
    const step=Math.max(240,Math.floor(innerHeight*.72));
    for(let top=0;top<height;top+=step){
      window.scrollTo({top,behavior:"instant"});
      await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
      await new Promise(resolve=>setTimeout(resolve,90));
    }
    window.scrollTo({top:0,behavior:"instant"});
    await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
  });
}
async function runCase(browser,scenario,viewport){
  const id=scenario.id+"-"+viewport.width;
  const context=await browser.newContext({
    viewport:{width:viewport.width,height:viewport.height},deviceScaleFactor:1,
    reducedMotion:"no-preference",recordVideo:{dir:videoDir,size:viewport}
  });
  const page=await context.newPage();
  const cdp=await context.newCDPSession(page);
  await cdp.send("Network.enable");
  await cdp.send("Network.setCacheDisabled",{cacheDisabled:true});
  await cdp.send("Network.emulateNetworkConditions",slowNetwork);
  await cdp.send("Emulation.setCPUThrottlingRate",{rate:4});
  await page.addInitScript(()=>{
    window.__ppsLayoutShiftEntries=[];
    if("PerformanceObserver" in window&&PerformanceObserver.supportedEntryTypes?.includes("layout-shift")){
      const observer=new PerformanceObserver(list=>{
        for(const entry of list.getEntries()){
          window.__ppsLayoutShiftEntries.push({
            value:entry.value,time:entry.startTime,hadRecentInput:entry.hadRecentInput,
            sources:(entry.sources||[]).map(source=>{
              const describe=node=>{
                if(!node)return null;
                const parts=[];let current=node;
                for(let depth=0;current&&depth<4;depth++,current=current.parentElement){
                  let part=current.tagName?.toLowerCase()||"unknown";
                  if(current.id){part+="#"+current.id;parts.unshift(part);break;}
                  if(typeof current.className==="string"){
                    const classes=current.className.trim().split(/\s+/).filter(Boolean).slice(0,3);
                    if(classes.length)part+="."+classes.join(".");
                  }
                  parts.unshift(part);
                }
                return parts.join(" > ");
              };
              const rect=value=>value?{x:value.x,y:value.y,width:value.width,height:value.height}:null;
              return {selector:describe(source.node),previousRect:rect(source.previousRect),currentRect:rect(source.currentRect)};
            })
          });
        }
      });
      observer.observe({type:"layout-shift",buffered:true});
    }
  });
  const pageErrors=[],consoleErrors=[],failedRequests=[],badResponses=[];
  page.on("pageerror",error=>pageErrors.push(error.message));
  page.on("console",message=>{if(message.type()==="error")consoleErrors.push(message.text());});
  page.on("requestfailed",request=>failedRequests.push({url:request.url(),error:request.failure()?.errorText||"unknown"}));
  page.on("response",response=>{if(response.status()>=400)badResponses.push({url:response.url(),status:response.status()});});
  let mock;
  if(scenario.role==="student"){
    mock=await mockSupabase(page,{role:"student",userId:participant.user_id,fixtures});
    await seedSupabaseSession(page,{userId:participant.user_id,email:participant.email});
  }else if(scenario.role==="owner"){
    mock=await mockSupabase(page,{role:"owner",userId:owner,fixtures});
    await seedSupabaseSession(page,{userId:owner,email:"cls-owner@example.test"});
  }else mock=await mockSupabase(page,{});
  const target=new URL(baseUrl);
  target.searchParams.set("pps-cls-case",id);
  target.hash=scenario.hash;
  let navigationError=null;
  try{
    await page.goto(target.toString(),{waitUntil:"domcontentloaded",timeout:60000});
    await waitForStableSurface(page,scenario);
    await page.waitForTimeout(1200);
    await scrollThroughContent(page);
    await page.waitForTimeout(250);
  }catch(error){navigationError=error.message;}
  const browserMetrics=await page.evaluate(()=>{
    const entries=window.__ppsLayoutShiftEntries||[];
    const sessions=[];
    const eligible=entries.filter(entry=>!entry.hadRecentInput&&Number.isFinite(entry.value)).sort((a,b)=>a.time-b.time);
    for(const entry of eligible){
      let session=sessions[sessions.length-1];
      if(!session||entry.time-session.startTime>5000||entry.time-session.lastTime>1000){
        session={startTime:entry.time,lastTime:entry.time,value:0,count:0};sessions.push(session);
      }
      session.value+=entry.value;session.lastTime=entry.time;session.count++;
    }
    const max=sessions.reduce((best,item)=>item.value>best.value?item:best,{value:0,count:0,startTime:null,lastTime:null});
    return {
      cls:Number(max.value.toFixed(6)),sessionCount:sessions.length,
      sessions:sessions.map(item=>({...item,value:Number(item.value.toFixed(6))})),
      observedShiftCount:entries.length,
      excludedRecentInputCount:entries.filter(item=>item.hadRecentInput).length,
      shifts:entries.map(item=>({...item,value:Number(item.value.toFixed(6)),time:Number(item.time.toFixed(2))})),
      viewport:{width:innerWidth,height:innerHeight,dpr:devicePixelRatio},
      document:{scrollWidth:document.documentElement.scrollWidth,scrollHeight:document.documentElement.scrollHeight}
    };
  });
  const screenshotPath=path.join(screenshotDir,id+".png");
  await page.screenshot({path:screenshotPath,fullPage:true,animations:"disabled"}).catch(()=>{});
  const videoPath=await page.video().path().catch(()=>null);
  await context.close();
  const videoOutput=path.join(videoDir,id+".webm");
  if(videoPath&&fs.existsSync(videoPath)&&videoPath!==videoOutput) fs.copyFileSync(videoPath,videoOutput);
  return {
    id,route:scenario.hash,role:scenario.role,viewport,navigation_error:navigationError,
    ...browserMetrics,page_errors:pageErrors,console_errors:consoleErrors,
    failed_requests:failedRequests,bad_responses:badResponses,
    intercepted_request_count:mock?.requests?.length||0,
    every_supabase_request_intercepted:(mock?.requests||[]).every(item=>item.intercepted===true),
    screenshot:fs.existsSync(screenshotPath)?path.relative(root,screenshotPath).replace(/\\/g,"/"):null,
    video:fs.existsSync(videoOutput)?path.relative(root,videoOutput).replace(/\\/g,"/"):null,
    review_threshold:0.1,
    interpretation:browserMetrics.cls>0.1?"REVIEW_REQUIRED":"MEASURED_BELOW_CLS_REVIEW_THRESHOLD"
  };
}
async function main(){
  fs.mkdirSync(screenshotDir,{recursive:true});fs.mkdirSync(videoDir,{recursive:true});
  const browser=await chromium.launch({headless:true,args:["--no-sandbox","--disable-dev-shm-usage"]});
  const results=[];
  try{
    for(const scenario of cases){
      for(const width of scenario.viewports){
        const viewport=viewportCases.find(item=>item.width===width);
        results.push(await runCase(browser,scenario,viewport));
      }
    }
  }finally{await browser.close();}
  const reviewRequired=results.filter(item=>item.interpretation==="REVIEW_REQUIRED");
  const summary={
    schema:1,status:reviewRequired.length?"MEASURED_WITH_REVIEW":"MEASURED_BELOW_CLS_REVIEW_THRESHOLD",
    generated_at:new Date().toISOString(),repository:"rc3dl/P.P.S",
    commit_sha:process.env.GITHUB_SHA||null,run_id:process.env.GITHUB_RUN_ID||null,
    run_attempt:process.env.GITHUB_RUN_ATTEMPT||null,preview_url:baseUrl,
    throttling:{network:"slow-4g",...slowNetwork,cpu_rate:4,cache_disabled:true},
    case_count:results.length,review_required_count:reviewRequired.length,cases:results,
    limitations:[
      "Chromium emulation does not replace physical iOS/Android measurement.",
      "CLS excludes hadRecentInput and uses the maximum session window (five-second maximum, one-second gap).",
      "The 0.1 threshold is a review trigger, not a field/Core Web Vitals compliance claim.",
      "Videos and screenshots document emulated runs only."
    ]
  };
  fs.writeFileSync(path.join(outDir,"report.json"),JSON.stringify(summary,null,2)+"\n");
  const lines=[
    "# P.P.S — cold-load Layout Shift audit","",
    "- SHA: "+(summary.commit_sha||"unavailable"),
    "- Run: "+(summary.run_id||"local")+" / attempt "+(summary.run_attempt||"1"),
    "- Network: slow 4G; CPU 4×; cache disabled.",
    "- Cases: "+summary.case_count+"; review trigger > 0.1: "+summary.review_required_count,
    "- Status: "+summary.status,"",
    "| Case | CLS | Raw shifts | Recent-input excluded | Screenshot | Video |",
    "|---|---:|---:|---:|---|---|",
    ...results.map(item=>"| "+item.id+" | "+item.cls.toFixed(4)+" | "+item.observedShiftCount+" | "+item.excludedRecentInputCount+" | "+(item.screenshot||"missing")+" | "+(item.video||"missing")+" |"),
    "","## Per-case source entries","",
    ...results.map(item=>"### "+item.id+"\n\nCLS "+item.cls.toFixed(4)+" — "+item.interpretation+".\n\n"+item.shifts.flatMap(shift=>shift.sources||[]).map(source=>"- "+(source.selector||"unknown")+"; previous "+JSON.stringify(source.previousRect)+"; current "+JSON.stringify(source.currentRect)).join("\n")),
    "","## Limitations","",...summary.limitations.map(item=>"- "+item)
  ];
  fs.writeFileSync(path.join(outDir,"report.md"),lines.join("\n")+"\n");
  console.log("PPS_LAYOUT_SHIFT_SUMMARY "+JSON.stringify({status:summary.status,case_count:summary.case_count,review_required_count:summary.review_required_count,report:path.join(outDir,"report.json")}));
  if(results.some(item=>item.navigation_error||item.page_errors.length||item.failed_requests.some(request=>request.url.includes("/rest/v1/")))){
    throw new Error("Layout Shift audit did not complete its browser/route contract; inspect its report.");
  }
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)) main().catch(error=>{console.error(error);process.exitCode=1;});
