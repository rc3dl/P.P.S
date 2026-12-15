import test from "node:test";
import assert from "node:assert/strict";
import {groupLayoutShiftEntries,summarizeLayoutShiftEntries} from "./pps-layout-shift-metrics.mjs";

test("groups shifts when gaps are at most one second",()=>{
 const sessions=groupLayoutShiftEntries([
  {time:100,value:0.02,hadRecentInput:false},
  {time:900,value:0.03,hadRecentInput:false},
  {time:2001,value:0.04,hadRecentInput:false}
 ]);
 assert.equal(sessions.length,2);
 assert.equal(sessions[0].value,0.05);
 assert.equal(sessions[1].value,0.04);
});

test("starts a new session after the five-second maximum window",()=>{
 const sessions=groupLayoutShiftEntries([
  {time:0,value:0.02,hadRecentInput:false},
  {time:1000,value:0.03,hadRecentInput:false},
  {time:2000,value:0.04,hadRecentInput:false},
  {time:3000,value:0.05,hadRecentInput:false},
  {time:4000,value:0.06,hadRecentInput:false},
  {time:5000,value:0.07,hadRecentInput:false},
  {time:5100,value:0.08,hadRecentInput:false}
 ]);
 assert.equal(sessions.length,2);
 assert.equal(sessions[0].value,0.27);
 assert.equal(sessions[1].value,0.08);
});

test("counts recent-input events but excludes them from CLS",()=>{
 const result=summarizeLayoutShiftEntries([
  {time:100,value:0.02,hadRecentInput:false},
  {time:200,value:0.8,hadRecentInput:true},
  {time:300,value:0.03,hadRecentInput:false}
 ]);
 assert.equal(result.cls,0.05);
 assert.equal(result.observedShiftCount,3);
 assert.equal(result.excludedRecentInputCount,1);
});

test("ignores invalid and negative measurements",()=>{
 const result=summarizeLayoutShiftEntries([
  {time:1,value:NaN,hadRecentInput:false},
  {time:2,value:-1,hadRecentInput:false},
  {time:3,value:0,hadRecentInput:true}
 ]);
 assert.equal(result.cls,0);
 assert.equal(result.sessionCount,0);
 assert.equal(result.excludedRecentInputCount,1);
});

test("uses maximum session CLS, not page-lifetime total",()=>{
 const result=summarizeLayoutShiftEntries([
  {time:0,value:0.08,hadRecentInput:false},
  {time:400,value:0.05,hadRecentInput:false},
  {time:6000,value:0.07,hadRecentInput:false},
  {time:6400,value:0.09,hadRecentInput:false}
 ]);
 assert.equal(result.sessions.length,2);
 assert.equal(result.sessions[0].value,0.13);
 assert.equal(result.sessions[1].value,0.16);
 assert.equal(result.cls,0.16);
 assert.notEqual(result.cls,0.29);
});


test("Layout Shift audit measures guest voting after the welcome screen has already been seen", async () => {
 const {layoutShiftScenarios}=await import("./pps-layout-shift-scenarios.mjs");
 const returning=layoutShiftScenarios.filter(item=>item.hash==="#votaciones/prenda"&&item.welcomeSeen);
 assert.deepEqual(returning.map(({role,viewports})=>({role,viewports})),[{role:"guest",viewports:[390]}]);
 assert.equal(returning[0].id,"guest-voting-welcome-seen");
 assert.equal(new Set(layoutShiftScenarios.map(item=>item.id)).size,layoutShiftScenarios.length);
});


test("Layout Shift audit repeats admin routes after the welcome screen has already been seen", async () => {
 const {layoutShiftScenarios}=await import("./pps-layout-shift-scenarios.mjs");
 const firstVisit=layoutShiftScenarios.filter(item=>item.hash==="#admin"&&!item.welcomeSeen);
 const returning=layoutShiftScenarios.filter(item=>item.hash==="#admin"&&item.welcomeSeen);
 assert.deepEqual(
  firstVisit.map(({role,viewports})=>({role,viewports})),
  [{role:"guest",viewports:[390]},{role:"owner",viewports:[390,1440]}]
 );
 assert.deepEqual(
  returning.map(({role,viewports})=>({role,viewports})),
  [{role:"guest",viewports:[390]},{role:"owner",viewports:[390,1440]}]
 );
 assert.equal(new Set(layoutShiftScenarios.map(item=>item.id)).size,layoutShiftScenarios.length);
 assert.equal(returning.every(item=>item.welcomeSeen===true),true);
});
