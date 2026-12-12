import { createHash } from "node:crypto";
import { canonicalId, dimensionFor, ENGINE_VERSION, SCHEMA_VERSION } from "./schema.mjs";

const hashText = value => createHash("sha256").update(String(value ?? "")).digest("hex");

export function createGraph({project,repository="",sha="",runId=null,runAttempt=null,sourceRoot="."}={}) {
  if (!project || !/^[a-z0-9][a-z0-9._-]*$/i.test(project)) throw new Error("A stable project namespace is required");
  return {
    schemaVersion:SCHEMA_VERSION, engineVersion:ENGINE_VERSION,
    project, meta:{repository,sha,runId,runAttempt,sourceRoot},
    nodes:[], edges:[], sources:[], findings:[], proposals:[]
  };
}

export class GraphBuilder {
  constructor(graph) {
    this.graph=graph;
    this.nodeById=new Map((graph.nodes||[]).map(node=>[node.id,node]));
    this.edgeById=new Map((graph.edges||[]).map(edge=>[edge.id,edge]));
    this.sourcePaths=new Set((graph.sources||[]).map(source=>source.path));
    this.nodeIds=new Set(this.nodeById.keys());
    this.edgeIds=new Set(this.edgeById.keys());
  }
  addNode(input) {
    const id=input.id || canonicalId(input.project || this.graph.project,input.type,input.key || input.path || input.name);
    const node={
      id,type:input.type,name:input.name || input.path || input.key || id,
      description:input.description || "",project:input.project || this.graph.project,
      path:input.path || null,status:input.status || "active",
      dimension:input.dimension || dimensionFor(input.type),
      schemaVersion:SCHEMA_VERSION,
      provenance:input.provenance || {state:input.state || "observed",source:input.source || null},
      metadata:input.metadata || {}
    };
    if (!node.type || typeof node.id!=="string" || !node.id.includes(":")) throw new Error("Node requires a namespaced id and type");
    const existing=this.nodeById.get(id);
    if (existing) {
      existing.provenance ??= node.provenance;
      existing.metadata={...existing.metadata,...node.metadata};
      return existing;
    }
    this.graph.nodes.push(node);
    this.nodeIds.add(id);
    this.nodeById.set(id,node);
    return node;
  }
  addEdge(input) {
    if (!this.nodeIds.has(input.from) || !this.nodeIds.has(input.to)) {
      throw new Error("Edge endpoints must already exist: "+input.from+" -> "+input.to);
    }
    const edge={
      id:input.id || "edge:"+hashText([input.from,input.type,input.to].join("|")).slice(0,24),
      from:input.from,to:input.to,type:input.type,direction:input.direction || "directed",
      status:input.status || "active",state:input.state || "observed",
      source:input.source || null,metadata:input.metadata || {}
    };
    if (this.edgeIds.has(edge.id)) return this.edgeById.get(edge.id) || null;
    this.graph.edges.push(edge);
    this.edgeIds.add(edge.id);
    this.edgeById.set(edge.id,edge);
    return edge;
  }
  addSource(source) {
    const path=String(source.path || "");
    if (!path) throw new Error("Source path is required");
    const item={path,sha256:source.sha256 || null,adapter:source.adapter || "unknown",bytes:source.bytes ?? null};
    if (!this.sourcePaths.has(path)) {
      this.graph.sources.push(item);
      this.sourcePaths.add(path);
    }
    return item;
  }
  finding({code,severity="info",message,source=null,metadata={}}) {
    this.graph.findings.push({code,severity,message,source,metadata});
  }
}
