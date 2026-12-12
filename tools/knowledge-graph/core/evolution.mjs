import { normalizeGraph,graphDigest } from "./normalize.mjs";
import { diffGraphs } from "./diff.mjs";
export function createSnapshot(graph) {
  const normalized=normalizeGraph(graph);
  const snapshot={schemaVersion:normalized.schemaVersion,engineVersion:normalized.engineVersion,project:normalized.project,meta:normalized.meta,digest:graphDigest(normalized),nodeCount:normalized.nodes.length,edgeCount:normalized.edges.length,graph:normalized};
  return snapshot;
}
export function compareSnapshots(before,after){return {fromDigest:before.digest,toDigest:after.digest,diff:diffGraphs(before.graph,after.graph)};}
export function evolutionSignals(graph,validation) {
  const nodeIds=new Set(graph.nodes.map(n=>n.id));
  const inbound=new Set(graph.edges.map(e=>e.to));
  const outbound=new Set(graph.edges.map(e=>e.from));
  return {
    orphanNodes:graph.nodes.filter(n=>!inbound.has(n.id)&&!outbound.has(n.id)).map(n=>n.id),
    unlinkedNodes:graph.nodes.filter(n=>!inbound.has(n.id)&&!outbound.has(n.id)).length,
    staleEvidence:graph.nodes.filter(n=>n.provenance?.state==="stale").map(n=>n.id),
    invalidNodes:graph.nodes.filter(n=>n.provenance?.state==="invalid").map(n=>n.id),
    danglingReferences:graph.edges.filter(e=>!nodeIds.has(e.from)||!nodeIds.has(e.to)).map(e=>e.id),
    validation:validation
  };
}
