import { ACYCLIC_RELATIONS, DIMENSIONS, EPISTEMIC_STATES, NODE_TYPES, RELATION_TYPES, SCHEMA_VERSION } from "./schema.mjs";

export function validateGraph(graph) {
  const errors=[],warnings=[];
  if (graph.schemaVersion!==SCHEMA_VERSION) errors.push("Unsupported schemaVersion");
  if (!Array.isArray(graph.nodes)||!Array.isArray(graph.edges)) return {ok:false,errors:["nodes and edges must be arrays"],warnings};
  const ids=new Set();
  for (const node of graph.nodes) {
    if (!node.id || ids.has(node.id)) errors.push("Missing or duplicate node id: "+node.id);
    ids.add(node.id);
    if (!NODE_TYPES.has(node.type)) errors.push("Unknown node type: "+node.type+" ("+node.id+")");
    if (!DIMENSIONS.has(node.dimension)) errors.push("Unknown dimension: "+node.dimension+" ("+node.id+")");
    if (!node.project) errors.push("Node project is missing: "+node.id);
    const state=node.provenance?.state;
    if (!EPISTEMIC_STATES.has(state)) errors.push("Invalid provenance state: "+node.id);
    if (!node.provenance?.source && !["proposed","inferred"].includes(state)) warnings.push("Node has no source provenance: "+node.id);
  }
  const edgeIds=new Set();
  for (const edge of graph.edges) {
    if (!edge.id || edgeIds.has(edge.id)) errors.push("Missing or duplicate edge id: "+edge.id);
    edgeIds.add(edge.id);
    if (!ids.has(edge.from)||!ids.has(edge.to)) errors.push("Dangling edge endpoint: "+edge.id);
    if (!RELATION_TYPES.has(edge.type)) errors.push("Unknown relation type: "+edge.type);
    if (edge.direction!=="directed" && edge.direction!=="undirected") errors.push("Invalid edge direction: "+edge.id);
    if (!EPISTEMIC_STATES.has(edge.state)) errors.push("Invalid edge epistemic state: "+edge.id);
  }
  for (const relation of ACYCLIC_RELATIONS) {
    const next=new Map();
    for (const edge of graph.edges.filter(e=>e.type===relation)) {
      if (!next.has(edge.from)) next.set(edge.from,[]);
      next.get(edge.from).push(edge.to);
    }
    const visiting=new Set(),visited=new Set();
    function visit(id) {
      if (visiting.has(id)) return true;
      if (visited.has(id)) return false;
      visiting.add(id);
      for (const target of next.get(id)||[]) if (visit(target)) return true;
      visiting.delete(id);visited.add(id);return false;
    }
    for (const id of next.keys()) if (visit(id)) { errors.push("Forbidden cycle in relation "+relation);break; }
  }
  return {ok:errors.length===0,errors,warnings,nodeCount:graph.nodes.length,edgeCount:graph.edges.length};
}
