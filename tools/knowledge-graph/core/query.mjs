export function getNode(graph,id) { return graph.nodes.find(n=>n.id===id) || null; }
export function directConnections(graph,id,{direction="both",types=null}={}) {
  const allowed=types?new Set(types):null;
  return graph.edges.filter(e=>(!allowed||allowed.has(e.type)) &&
    ((direction!=="in"&&e.from===id)||(direction!=="out"&&e.to===id)));
}
export function dependencies(graph,id,{transitive=false,types=["depends_on","requires","uses"]}={}) {
  const allowed=new Set(types),seen=new Set(),result=[];
  function visit(current,depth) {
    for (const e of graph.edges.filter(x=>x.from===current&&allowed.has(x.type))) {
      if (seen.has(e.to)) continue;
      seen.add(e.to);result.push({node:getNode(graph,e.to),depth,edge:e});
      if (transitive) visit(e.to,depth+1);
    }
  }
  visit(id,1);return result;
}
export function testsFor(graph,id) {
  const ids=new Set([id]),queue=[id];
  while(queue.length) {
    const current=queue.shift();
    for (const e of graph.edges.filter(x=>x.to===current&&["validates","tests"].includes(x.type))) {
      if(!ids.has(e.from)){ids.add(e.from);queue.push(e.from);}
    }
  }
  return graph.nodes.filter(n=>n.type==="test"||n.type==="test_suite").filter(n=>ids.has(n.id));
}
export function artifactsProducedBy(graph,workflowId) {
  const workflow=getNode(graph,workflowId);if(!workflow)return [];
  const descendants=new Set([workflowId]),queue=[workflowId];
  while(queue.length){const id=queue.shift();for(const e of graph.edges.filter(x=>x.from===id&&["contains","executes","produces"].includes(x.type)))if(!descendants.has(e.to)){descendants.add(e.to);queue.push(e.to);}}
  return graph.nodes.filter(n=>n.type==="artifact"&&[...descendants].some(id=>graph.edges.some(e=>e.from===id&&e.to===n.id&&e.type==="produces")));
}
export function shortestPath(graph,from,to) {
  if(!getNode(graph,from)||!getNode(graph,to)) return null;
  const queue=[[from]],visited=new Set([from]);
  while(queue.length){const path=queue.shift(),last=path.at(-1);if(last===to)return path;
    for(const e of graph.edges.filter(x=>x.from===last))if(!visited.has(e.to)){visited.add(e.to);queue.push([...path,e.to]);}}
  return null;
}
export function nodesWithoutValidation(graph) {
  const validated=new Set(graph.edges.filter(e=>e.type==="validates"&&e.state==="verified").map(e=>e.to));
  return graph.nodes.filter(n=>["component","function","route","capability","skill","script"].includes(n.type)&&!validated.has(n.id));
}
export function capabilitiesWithoutImplementation(graph) {
  const implemented=new Set(graph.edges.filter(e=>e.type==="implements"&&["observed","verified"].includes(e.state)).map(e=>e.to));
  return graph.nodes.filter(n=>n.type==="capability"&&!implemented.has(n.id));
}
export function evidenceForRelation(graph,edgeId) {
  const edge=graph.edges.find(e=>e.id===edgeId);if(!edge)return [];
  return [edge.source,...(edge.metadata.evidence||[])].filter(Boolean);
}
