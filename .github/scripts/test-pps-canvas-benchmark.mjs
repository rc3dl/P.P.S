import test from "node:test";
import assert from "node:assert/strict";
import { resetCanvasSampleStats } from "./canvas-sample-stats.mjs";

test("sample reset clears every counter and observer buffer for an exact measurement window",()=>{
  const stats={
    frames:[{startTime:1}],methodCalls:1234,methodMs:52.4,rafIntervals:[16.7,20],
    longTasks:[{durationMs:80}],longAnimationFrames:[{durationMs:70}],
    canvasRafCallbackMs:[{durationMs:3}],current:{apiMs:1},lastRaf:123,
    sampleStartedAt:0
  };
  resetCanvasSampleStats(stats,500);
  assert.deepEqual(stats,{
    frames:[],methodCalls:0,methodMs:0,rafIntervals:[],longTasks:[],
    longAnimationFrames:[],canvasRafCallbackMs:[],current:null,lastRaf:0,
    sampleStartedAt:500
  });
});
test("sample reset rejects invalid state and timestamp",()=>{
  assert.throws(()=>resetCanvasSampleStats(null,10),/state must be an object/);
  assert.throws(()=>resetCanvasSampleStats({},Number.NaN),/finite number/);
});
