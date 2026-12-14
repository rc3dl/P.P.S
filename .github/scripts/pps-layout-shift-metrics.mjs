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
