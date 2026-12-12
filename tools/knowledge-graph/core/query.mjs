function adjacencyIndex(edges, predicate = null, endpoint = "from") {
  const index=new Map();
  for(const edge of edges || []) {
    if(predicate && !predicate(edge)) continue;
    const key=edge[endpoint];
    if(!index.has(key)) index.set(key,[]);
    index.get(key).push(edge);
  }
  return index;
}

export function getNode(graph,id) {
  return (graph?.nodes || []).find(node=>node.id===id) || null;
}

export function directConnections(graph,id,{direction="both",types=null}={}) {
  const allowed=types?new Set(types):null;
  return (graph?.edges || []).filter(edge=>
    (!allowed || allowed.has(edge.type)) &&
    ((direction!=="in" && edge.from===id) || (direction!=="out" && edge.to===id))
  );
}

export function dependencies(graph,id,{transitive=false,types=["depends_on","requires","uses"]}={}) {
  const allowed=new Set(types);
  const outgoing=adjacencyIndex(graph?.edges || [],edge=>allowed.has(edge.type));
  const seen=new Set([id]);
  const result=[];
  const stack=(outgoing.get(id)||[]).slice().reverse().map(edge=>({edge,depth:1}));
  while(stack.length) {
    const current=stack.pop();
    if(seen.has(current.edge.to)) continue;
    seen.add(current.edge.to);
    result.push({node:getNode(graph,current.edge.to),depth:current.depth,edge:current.edge});
    if(transitive) {
      const next=outgoing.get(current.edge.to)||[];
      for(let index=next.length-1;index>=0;index--) {
        stack.push({edge:next[index],depth:current.depth+1});
      }
    }
  }
  return result;
}

export function testsFor(graph,id) {
  const incoming=adjacencyIndex(graph?.edges || [],edge=>["validates","tests"].includes(edge.type),"to");
  const visited=new Set([id]),queue=[id];
  for(let cursor=0;cursor<queue.length;cursor++) {
    const current=queue[cursor];
    for(const edge of incoming.get(current)||[]) {
      if(!visited.has(edge.from)) {
        visited.add(edge.from);
        queue.push(edge.from);
      }
    }
  }
  return (graph?.nodes || []).filter(node=>
    ["test","test_suite"].includes(node.type) && visited.has(node.id)
  );
}

export function artifactsProducedBy(graph,workflowId) {
  if(!getNode(graph,workflowId)) return [];
  const nodes=new Map((graph?.nodes || []).map(node=>[node.id,node]));
  const outgoing=adjacencyIndex(graph?.edges || [],edge=>["contains","executes","produces"].includes(edge.type));
  const descendants=new Set([workflowId]),queue=[workflowId],produced=new Set();
  for(let cursor=0;cursor<queue.length;cursor++) {
    const current=queue[cursor];
    for(const edge of outgoing.get(current)||[]) {
      if(edge.type==="produces" && nodes.get(edge.to)?.type==="artifact") produced.add(edge.to);
      if(nodes.has(edge.to) && !descendants.has(edge.to)) {
        descendants.add(edge.to);
        queue.push(edge.to);
      }
    }
  }
  return (graph?.nodes || []).filter(node=>node.type==="artifact"&&produced.has(node.id));
}

export function shortestPath(graph,from,to) {
  const nodes=new Map((graph?.nodes || []).map(node=>[node.id,node]));
  if(!nodes.has(from)||!nodes.has(to)) return null;
  if(from===to) return [from];
  const outgoing=adjacencyIndex(graph?.edges || []);
  const parent=new Map([[from,null]]),queue=[from];
  for(let cursor=0;cursor<queue.length;cursor++) {
    const current=queue[cursor];
    for(const edge of outgoing.get(current)||[]) {
      if(!nodes.has(edge.to)||parent.has(edge.to)) continue;
      parent.set(edge.to,current);
      if(edge.to===to) {
        const result=[to];
        let previous=current;
        while(previous!==null) {
          result.push(previous);
          previous=parent.get(previous);
        }
        return result.reverse();
      }
      queue.push(edge.to);
    }
  }
  return null;
}

export function nodesWithoutValidation(graph) {
  const validated=new Set((graph?.edges || []).filter(edge=>edge.type==="validates"&&edge.state==="verified").map(edge=>edge.to));
  return (graph?.nodes || []).filter(node=>
    ["component","function","route","capability","skill","script"].includes(node.type)&&!validated.has(node.id)
  );
}

export function capabilitiesWithoutImplementation(graph) {
  const implemented=new Set((graph?.edges || []).filter(edge=>edge.type==="implements"&&["observed","verified"].includes(edge.state)).map(edge=>edge.to));
  return (graph?.nodes || []).filter(node=>node.type==="capability"&&!implemented.has(node.id));
}

export function evidenceForRelation(graph,edgeId) {
  const edge=(graph?.edges || []).find(item=>item.id===edgeId);
  if(!edge) return [];
  return [edge.source,...(edge.metadata?.evidence||[])].filter(Boolean);
}
