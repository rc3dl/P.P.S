export function analyzeImpact(graph,changedIds) {
  const nodes=new Map(graph.nodes.map(n=>[n.id,n]));
  const direct=new Map(),queue=[];
  for(const id of changedIds) if(nodes.has(id)){direct.set(id,{id,depth:0,reason:"changed"});queue.push(id);}
  const dependencyRelations=new Set(["depends_on","imports","calls","uses","requires","implements","validates","executes","produces","consumes"]);
  while(queue.length){
    const id=queue.shift(),depth=direct.get(id).depth;
    for(const edge of graph.edges) {
      let next=null,reason=null;
      if(edge.from===id&&dependencyRelations.has(edge.type)){next=edge.to;reason="direct downstream via "+edge.type;}
      else if(edge.to===id&&dependencyRelations.has(edge.type)){next=edge.from;reason="upstream consumer via "+edge.type;}
      if(next&&nodes.has(next)&&!direct.has(next)){
        direct.set(next,{id:next,depth:depth+1,reason});queue.push(next);
      }
    }
  }
  const result=[...direct.values()].map(item=>({...item,node:nodes.get(item.id),classification:item.depth===0?"direct":"indirect"}));
  const recommendedTests=result.filter(x=>x.node.type==="test"||x.node.type==="test_suite");
  return {changed:[...changedIds],affected:result.sort((a,b)=>a.depth-b.depth||a.id.localeCompare(b.id)),recommendedTests,mandatoryTests:graph.nodes.filter(n=>n.type==="test"&&n.metadata.mandatory===true)};
}
