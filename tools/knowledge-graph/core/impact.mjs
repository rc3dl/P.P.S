const DEPENDENCY_RELATIONS=new Set([
  "depends_on","imports","calls","uses","requires","implements","validates","executes","produces","consumes"
]);

export function analyzeImpact(graph,changedIds) {
  const nodes=new Map((graph?.nodes || []).map(node=>[node.id,node]));
  const adjacent=new Map();
  const connect=(from,to,reason)=>{
    if(!adjacent.has(from)) adjacent.set(from,[]);
    adjacent.get(from).push({id:to,reason});
  };
  for(const edge of graph?.edges || []) {
    if(!DEPENDENCY_RELATIONS.has(edge.type)||!nodes.has(edge.from)||!nodes.has(edge.to)) continue;
    connect(edge.from,edge.to,"downstream via "+edge.type);
    connect(edge.to,edge.from,"upstream via "+edge.type);
  }
  const visited=new Map(),queue=[];
  for(const id of changedIds || []) {
    if(nodes.has(id)&&!visited.has(id)) {
      visited.set(id,{id,depth:0,reason:"changed"});
      queue.push(id);
    }
  }
  for(let cursor=0;cursor<queue.length;cursor++) {
    const id=queue[cursor],depth=visited.get(id).depth;
    for(const next of adjacent.get(id)||[]) {
      if(visited.has(next.id)) continue;
      visited.set(next.id,{id:next.id,depth:depth+1,reason:next.reason});
      queue.push(next.id);
    }
  }
  const result=[...visited.values()].map(item=>({
    ...item,node:nodes.get(item.id),classification:item.depth===0?"direct":"indirect"
  }));
  const recommendedTests=result.filter(item=>item.node.type==="test"||item.node.type==="test_suite");
  return {
    changed:[...(changedIds || [])],
    affected:result.sort((a,b)=>a.depth-b.depth||a.id.localeCompare(b.id)),
    recommendedTests,
    mandatoryTests:(graph?.nodes || []).filter(node=>node.type==="test"&&node.metadata?.mandatory===true)
  };
}
