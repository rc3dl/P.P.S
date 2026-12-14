export function resetCanvasSampleStats(stats,sampleStartedAt){
  if(!stats||typeof stats!=="object")throw new TypeError("Canvas sample state must be an object.");
  if(typeof sampleStartedAt!=="number"||!Number.isFinite(sampleStartedAt))throw new TypeError("Canvas sample start time must be a finite number.");
  stats.frames=[];
  stats.methodCalls=0;
  stats.methodMs=0;
  stats.rafIntervals=[];
  stats.longTasks=[];
  stats.longAnimationFrames=[];
  stats.canvasRafCallbackMs=[];
  stats.current=null;
  stats.lastRaf=0;
  stats.sampleStartedAt=sampleStartedAt;
}
