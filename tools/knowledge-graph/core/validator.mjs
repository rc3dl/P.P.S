import { ACYCLIC_RELATIONS, DIMENSIONS, EPISTEMIC_STATES, NODE_TYPES, RELATION_TYPES, SCHEMA_VERSION } from "./schema.mjs";

export function validateGraph(graph) {
  const errors=[],warnings=[];
  if(!graph||typeof graph!=="object"||Array.isArray(graph)) {
    return {ok:false,errors:["graph must be an object"],warnings};
  }
  if(graph.schemaVersion!==SCHEMA_VERSION) errors.push("Unsupported schemaVersion");
  if(!Array.isArray(graph.nodes)||!Array.isArray(graph.edges)) {
    return {ok:false,errors:[...errors,"nodes and edges must be arrays"],warnings};
  }
  const ids=new Set(),nodesById=new Map();
  for(const node of graph.nodes) {
    if(!node||typeof node!=="object"||Array.isArray(node)) {
      errors.push("Invalid node record");
      continue;
    }
    if(typeof node.id!=="string"||!node.id||!node.id.includes(":")||ids.has(node.id)) {
      errors.push("Missing, invalid or duplicate node id: "+String(node.id));
    }
    if(typeof node.id==="string"&&node.id) {
      ids.add(node.id);
      if(!nodesById.has(node.id)) nodesById.set(node.id,node);
    }
    if(!NODE_TYPES.has(node.type)) errors.push("Unknown node type: "+node.type+" ("+node.id+")");
    if(!DIMENSIONS.has(node.dimension)) errors.push("Unknown dimension: "+node.dimension+" ("+node.id+")");
    if(typeof node.project!=="string"||!node.project) errors.push("Node project is missing: "+node.id);
    const state=node.provenance?.state;
    if(!EPISTEMIC_STATES.has(state)) errors.push("Invalid provenance state: "+node.id);
    if(!node.provenance?.source&&!["proposed","inferred"].includes(state)) {
      warnings.push("Node has no source provenance: "+node.id);
    }
    if(node.metadata!==undefined&&(!node.metadata||typeof node.metadata!=="object"||Array.isArray(node.metadata))) {
      errors.push("Invalid node metadata: "+node.id);
    }
  }

  const edgeIds=new Set(),outgoingByRelation=new Map(),nodesByRelation=new Map();
  for(const edge of graph.edges) {
    if(!edge||typeof edge!=="object"||Array.isArray(edge)) {
      errors.push("Invalid edge record");
      continue;
    }
    if(typeof edge.id!=="string"||!edge.id||edgeIds.has(edge.id)) {
      errors.push("Missing or duplicate edge id: "+String(edge.id));
    }
    if(typeof edge.id==="string"&&edge.id) edgeIds.add(edge.id);
    if(!ids.has(edge.from)||!ids.has(edge.to)) errors.push("Dangling edge endpoint: "+edge.id);
    if(!RELATION_TYPES.has(edge.type)) errors.push("Unknown relation type: "+edge.type);
    if(edge.direction!=="directed"&&edge.direction!=="undirected") errors.push("Invalid edge direction: "+edge.id);
    if(!EPISTEMIC_STATES.has(edge.state)) errors.push("Invalid edge epistemic state: "+edge.id);
    if(edge.metadata!==undefined&&(!edge.metadata||typeof edge.metadata!=="object"||Array.isArray(edge.metadata))) {
      errors.push("Invalid edge metadata: "+edge.id);
    }
    if(ACYCLIC_RELATIONS.has(edge.type)&&ids.has(edge.from)&&ids.has(edge.to)) {
      if(!outgoingByRelation.has(edge.type)) outgoingByRelation.set(edge.type,new Map());
      if(!nodesByRelation.has(edge.type)) nodesByRelation.set(edge.type,new Set());
      const outgoing=outgoingByRelation.get(edge.type),active=nodesByRelation.get(edge.type);
      if(!outgoing.has(edge.from)) outgoing.set(edge.from,[]);
      outgoing.get(edge.from).push(edge.to);
      active.add(edge.from);
      active.add(edge.to);
    }
  }

  // Kahn's algorithm is iterative and cannot overflow the JS call stack on deep graphs.
  for(const relation of ACYCLIC_RELATIONS) {
    const outgoing=outgoingByRelation.get(relation);
    const active=nodesByRelation.get(relation);
    if(!outgoing||!active?.size) continue;
    const indegree=new Map([...active].map(id=>[id,0]));
    for(const targets of outgoing.values()) {
      for(const target of targets) indegree.set(target,(indegree.get(target)||0)+1);
    }
    const queue=[...indegree].filter(([,degree])=>degree===0).map(([id])=>id);
    let visited=0;
    for(let cursor=0;cursor<queue.length;cursor++) {
      const id=queue[cursor];
      visited++;
      for(const target of outgoing.get(id)||[]) {
        const nextDegree=indegree.get(target)-1;
        indegree.set(target,nextDegree);
        if(nextDegree===0) queue.push(target);
      }
    }
    if(visited!==active.size) errors.push("Forbidden cycle in relation "+relation);
  }
  return {ok:errors.length===0,errors,warnings,nodeCount:graph.nodes.length,edgeCount:graph.edges.length};
}
