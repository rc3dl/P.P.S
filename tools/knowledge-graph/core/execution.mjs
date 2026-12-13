import { createHash } from "node:crypto";
import { graphDigest } from "./normalize.mjs";
import { getNode,directConnections,dependencies,shortestPath,testsFor,artifactsProducedBy,evidenceForRelation } from "./query.mjs";
import { analyzeImpact } from "./impact.mjs";

const ENGINE_VERSION="0.1.0";
const MAX_PLAN_STEPS=100;
const TOOL_ID=/^[a-z][a-zA-Z0-9._-]{0,63}$/;
const STEP_ID=/^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$/;
const hash=value=>createHash("sha256").update(JSON.stringify(value)).digest("hex");

function asObject(value) {
  if(!value||typeof value!=="object"||Array.isArray(value)) throw new TypeError("Tool input must be an object");
  return value;
}
function onlyKeys(input,allowed) {
  for(const key of Object.keys(input)) if(!allowed.includes(key)) throw new TypeError("Unknown input field: "+key);
}
function requireString(value,name) {
  if(typeof value!=="string"||!value.trim()) throw new TypeError(name+" must be a non-empty string");
}
function stringArray(value,name,{allowEmpty=false}={}) {
  if(!Array.isArray(value)||(!allowEmpty&&!value.length)||!value.every(item=>typeof item==="string"&&item.trim())) {
    throw new TypeError(name+" must be an array of non-empty strings");
  }
}
function validateIdInput(input) {
  asObject(input);onlyKeys(input,["id"]);requireString(input.id,"id");
}
function incidentEdges(graph,ids,types=null) {
  const selected=new Set(ids),allowed=types?new Set(types):null;
  return (graph.edges||[]).filter(edge=>
    (!allowed||allowed.has(edge.type))&&(selected.has(edge.from)||selected.has(edge.to))
  );
}
function supportFor(graph,definition,input) {
  const nodeIds=[...new Set(definition.nodeRefs(input,graph))];
  const nodes=nodeIds.map(id=>getNode(graph,id)).filter(Boolean);
  const missingNodes=nodeIds.filter(id=>!getNode(graph,id));
  const edges=definition.edgeRefs?definition.edgeRefs(graph,input):incidentEdges(graph,nodeIds,definition.relationTypes||null);
  const uniqueEdges=[...new Map(edges.map(edge=>[edge.id,edge])).values()];
  const sourcePaths=[...new Set([
    ...nodes.map(node=>node.provenance?.source?.path).filter(Boolean),
    ...uniqueEdges.map(edge=>edge.source?.path).filter(Boolean)
  ])].sort();
  const states=uniqueEdges.map(edge=>edge.state);
  const epistemicLevel=states.includes("invalid")?"invalid":
    states.includes("stale")?"stale":
    states.includes("inferred")?"inferred":
    states.includes("observed")?"observed":
    states.includes("verified")?"verified":
    states.includes("declared")?"declared":"node-only";
  return {nodeIds,edgeIds:uniqueEdges.map(edge=>edge.id).sort(),sourcePaths,epistemicLevel,missingNodes};
}

export class ExecutionRegistry {
  #tools=new Map();
  register(definition) {
    if(!definition||typeof definition!=="object") throw new TypeError("Execution tool definition is required");
    if(typeof definition.id!=="string"||!TOOL_ID.test(definition.id)) throw new TypeError("Invalid execution tool id");
    if(typeof definition.validate!=="function"||typeof definition.run!=="function") {
      throw new TypeError("Execution tool requires validate() and run()");
    }
    if(this.#tools.has(definition.id)) throw new Error("Duplicate execution tool: "+definition.id);
    const tool=Object.freeze({
      mode:"read-only",description:"",capability:"kge.read-only-query",relationTypes:null,nodeRefs:()=>[],...definition
    });
    this.#tools.set(tool.id,tool);
    return this;
  }
  get(id) { return this.#tools.get(id); }
  list() {
    return [...this.#tools.values()].map(({id,mode,description,capability,relationTypes})=>({
      id,mode,description,capability,relationTypes
    })).sort((a,b)=>a.id.localeCompare(b.id));
  }
}

export function createDefaultExecutionRegistry() {
  const registry=new ExecutionRegistry();
  registry.register({
    id:"graph.node",description:"Inspect a node and its direct relationships.",
    validate:validateIdInput,nodeRefs:input=>[input.id],
    run:({graph,input})=>({node:getNode(graph,input.id),connections:directConnections(graph,input.id)})
  });
  registry.register({
    id:"graph.connections",description:"List incoming and outgoing graph relationships.",
    validate(input) {
      asObject(input);onlyKeys(input,["id","direction","types"]);requireString(input.id,"id");
      if(input.direction!==undefined&&!["in","out","both"].includes(input.direction)) throw new TypeError("direction must be in, out or both");
      if(input.types!==undefined) stringArray(input.types,"types");
    },
    nodeRefs:input=>[input.id],
    run:({graph,input})=>({node:getNode(graph,input.id),connections:directConnections(graph,input.id,input)})
  });
  registry.register({
    id:"graph.dependencies",description:"Find direct or transitive dependencies iteratively.",
    validate(input) {
      asObject(input);onlyKeys(input,["id","transitive","types"]);requireString(input.id,"id");
      if(input.transitive!==undefined&&typeof input.transitive!=="boolean") throw new TypeError("transitive must be boolean");
      if(input.types!==undefined) stringArray(input.types,"types");
    },
    nodeRefs:input=>[input.id],relationTypes:["depends_on","requires","uses"],
    run:({graph,input})=>({node:getNode(graph,input.id),dependencies:dependencies(graph,input)})
  });
  registry.register({
    id:"graph.shortestPath",description:"Find the shortest directed path between two existing nodes.",
    validate(input) {
      asObject(input);onlyKeys(input,["from","to"]);requireString(input.from,"from");requireString(input.to,"to");
    },
    nodeRefs:input=>[input.from,input.to],
    run:({graph,input})=>({from:input.from,to:input.to,path:shortestPath(graph,input.from,input.to)})
  });
  registry.register({
    id:"graph.testsFor",description:"Find test nodes linked by validates/tests relationships.",
    validate:validateIdInput,nodeRefs:input=>[input.id],relationTypes:["validates","tests"],
    run:({graph,input})=>({node:getNode(graph,input.id),tests:testsFor(graph,input.id)})
  });
  registry.register({
    id:"graph.artifactsProducedBy",description:"Find artifacts produced by a workflow and its contained steps.",
    validate:validateIdInput,nodeRefs:input=>[input.id],relationTypes:["contains","executes","produces"],
    run:({graph,input})=>({workflow:getNode(graph,input.id),artifacts:artifactsProducedBy(graph,input.id)})
  });
  registry.register({
    id:"graph.impact",description:"Analyze upstream/downstream impact for changed graph nodes.",
    validate(input) { asObject(input);onlyKeys(input,["changedIds"]);stringArray(input.changedIds,"changedIds"); },
    nodeRefs:input=>input.changedIds,
    run:({graph,input})=>analyzeImpact(graph,input.changedIds)
  });
  registry.register({
    id:"graph.evidenceForRelation",description:"Inspect evidence attached to an exact relationship.",
    validate(input) { asObject(input);onlyKeys(input,["edgeId"]);requireString(input.edgeId,"edgeId"); },
    nodeRefs:(input,graph)=>{
      const edge=(graph.edges||[]).find(item=>item.id===input.edgeId);
      return edge?[edge.from,edge.to]:[];
    },
    edgeRefs:(graph,input)=>{
      const edge=(graph.edges||[]).find(item=>item.id===input.edgeId);
      return edge?[edge]:[];
    },
    validateReference:(graph,input)=>(graph.edges||[]).some(edge=>edge.id===input.edgeId),
    run:({graph,input})=>({edge:(graph.edges||[]).find(edge=>edge.id===input.edgeId)||null,evidence:evidenceForRelation(graph,input.edgeId)})
  });
  return registry;
}

function topologicalSteps(steps) {
  const byId=new Map(steps.map(step=>[step.id,step]));
  const indegree=new Map(steps.map(step=>[step.id,step.dependsOn.length]));
  const dependants=new Map(steps.map(step=>[step.id,[]]));
  const position=new Map(steps.map((step,index)=>[step.id,index]));
  for(const step of steps) for(const dependency of step.dependsOn) {
    if(!byId.has(dependency)) throw new Error("Unknown step dependency: "+dependency);
    dependants.get(dependency).push(step.id);
  }
  const queue=steps.filter(step=>indegree.get(step.id)===0).map(step=>step.id);
  const ordered=[];
  for(let cursor=0;cursor<queue.length;cursor++) {
    const id=queue[cursor];ordered.push(byId.get(id));
    for(const child of dependants.get(id)) {
      const next=indegree.get(child)-1;indegree.set(child,next);
      if(next===0) queue.push(child);
    }
    const tail=queue.slice(cursor+1).sort((a,b)=>position.get(a)-position.get(b));
    queue.splice(cursor+1,queue.length-cursor-1,...tail);
  }
  if(ordered.length!==steps.length) throw new Error("Execution plan contains a dependency cycle");
  return ordered;
}

function payloadOf(plan) {
  return {schemaVersion:plan.schemaVersion,engineVersion:plan.engineVersion,graphDigest:plan.graphDigest,steps:plan.steps};
}

export class ExecutionEngine {
  constructor(graph,{registry=createDefaultExecutionRegistry()}={}) {
    if(!graph||typeof graph!=="object"||!Array.isArray(graph.nodes)||!Array.isArray(graph.edges)) {
      throw new TypeError("ExecutionEngine requires a graph with nodes and edges");
    }
    this.graph=graph;this.registry=registry;
  }

  plan(requests) {
    if(!Array.isArray(requests)||requests.length===0) throw new TypeError("Execution plan requires at least one request");
    if(requests.length>MAX_PLAN_STEPS) throw new RangeError("Execution plan exceeds "+MAX_PLAN_STEPS+" steps");
    const ids=new Set();
    for(const request of requests) {
      if(!request||typeof request!=="object"||Array.isArray(request)) throw new TypeError("Each execution request must be an object");
      if(typeof request.id!=="string"||!STEP_ID.test(request.id)) throw new TypeError("Invalid execution step id");
      if(ids.has(request.id)) throw new Error("Duplicate execution step id: "+request.id);
      ids.add(request.id);
    }
    const steps=requests.map(request=>{
      const tool=this.registry.get(request.tool);
      if(!tool) throw new Error("Unregistered execution tool: "+request.tool);
      if(tool.mode!=="read-only") throw new Error("Only registered read-only query tools may execute");
      const input=asObject(request.input||{});
      tool.validate(input);
      const dependsOn=request.dependsOn===undefined?[]:request.dependsOn;
      stringArray(dependsOn,"dependsOn",{allowEmpty:true});
      if(new Set(dependsOn).size!==dependsOn.length) throw new Error("Duplicate dependsOn reference in step "+request.id);
      if(dependsOn.includes(request.id)) throw new Error("Execution step cannot depend on itself: "+request.id);
      const support=supportFor(this.graph,tool,input);
      if(tool.validateReference&&!tool.validateReference(this.graph,input)) support.missingNodes.push("edge:"+input.edgeId);
      return {
        id:request.id,tool:tool.id,capability:tool.capability,mode:tool.mode,description:tool.description,
        input:{...input},dependsOn:[...dependsOn],status:support.missingNodes.length?"blocked":"ready",
        blockedReasons:support.missingNodes.map(id=>"Missing graph reference: "+id),support
      };
    });
    for(const step of steps) for(const dependency of step.dependsOn) {
      if(!ids.has(dependency)) throw new Error("Unknown step dependency "+dependency+" in "+step.id);
    }
    topologicalSteps(steps);
    const payload={schemaVersion:1,engineVersion:ENGINE_VERSION,graphDigest:graphDigest(this.graph),steps};
    return {...payload,planId:hash(payload)};
  }

  async execute(plan) {
    if(!plan||typeof plan!=="object"||!Array.isArray(plan.steps)) throw new TypeError("Invalid execution plan");
    if(plan.graphDigest!==graphDigest(this.graph)) throw new Error("Execution plan graph digest is stale");
    if(plan.planId!==hash(payloadOf(plan))) throw new Error("Execution plan integrity check failed");
    const ordered=topologicalSteps(plan.steps),results=new Map(),outputs=[];
    for(const step of ordered) {
      const failedDependency=step.dependsOn.find(id=>results.get(id)?.status!=="completed");
      if(failedDependency) {
        const output={id:step.id,tool:step.tool,status:"skipped",reason:"Prerequisite step did not complete: "+failedDependency,support:step.support};
        results.set(step.id,output);outputs.push(output);continue;
      }
      if(step.status!=="ready") {
        const output={id:step.id,tool:step.tool,status:"blocked",reason:step.blockedReasons?.join("; ")||"Plan step is not ready.",support:step.support};
        results.set(step.id,output);outputs.push(output);continue;
      }
      const tool=this.registry.get(step.tool);
      if(!tool||tool.mode!=="read-only") {
        const output={id:step.id,tool:step.tool,status:"failed",reason:"Read-only execution tool is no longer registered.",support:step.support};
        results.set(step.id,output);outputs.push(output);continue;
      }
      try {
        const result=await tool.run({graph:this.graph,input:step.input,results});
        const output={id:step.id,tool:step.tool,status:"completed",result,resultSha256:hash(result),support:step.support};
        results.set(step.id,output);outputs.push(output);
      } catch(error) {
        const output={id:step.id,tool:step.tool,status:"failed",reason:String(error?.message||error).slice(0,500),support:step.support};
        results.set(step.id,output);outputs.push(output);
      }
    }
    const counts={completed:0,blocked:0,skipped:0,failed:0};
    for(const result of outputs) counts[result.status]=(counts[result.status]||0)+1;
    return {
      schemaVersion:1,engineVersion:ENGINE_VERSION,planId:plan.planId,graphDigest:plan.graphDigest,
      policy:"read-only-queries-only",results:outputs,
      summary:{total:outputs.length,...counts,ok:counts.failed===0&&counts.blocked===0&&counts.skipped===0}
    };
  }
}
