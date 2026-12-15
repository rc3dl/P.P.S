#!/usr/bin/env node
import crypto from "node:crypto";
import path from "node:path";

export const BASELINE_MEMORY_SCHEMA = 1;
export const BASELINE_STATES = Object.freeze([
  "NOT_RUN","RUNNING","PASSED_CLEAN","FAILED","REVIEW_REQUIRED",
  "REUSED_VALID","INVALIDATED","EXPIRED","BLOCKED"
]);
const SHA256 = /^(?:sha256:)?[a-f0-9]{64}$/i;
const SOURCE_SHA = /^(?:[a-f0-9]{40}|[a-f0-9]{64})$/i;
const POSITIVE_INT = value => Number.isSafeInteger(Number(value)) && Number(value) > 0;
function assert(condition,message){if(!condition)throw new Error(message);}
function digest(value,label){
  assert(typeof value==="string"&&SHA256.test(value),label+" must be a SHA-256 digest.");
  return value.toLowerCase().replace(/^sha256:/,"");
}
function sourceSha(value,label){
  assert(typeof value==="string"&&SOURCE_SHA.test(value),label+" must be a full Git commit SHA or a SHA-256 source identifier.");
  return value.toLowerCase();
}
function canonical(value){
  if(value===null||typeof value==="string"||typeof value==="boolean")return JSON.stringify(value);
  if(typeof value==="number"){assert(Number.isFinite(value),"Non-finite numbers are not valid JSON.");return JSON.stringify(value);}
  if(Array.isArray(value))return "["+value.map(canonical).join(",")+"]";
  assert(value&&typeof value==="object","Only JSON-compatible values can be fingerprinted.");
  return "{"+Object.keys(value).filter(k=>value[k]!==undefined).sort().map(k=>JSON.stringify(k)+":"+canonical(value[k])).join(",")+"}";
}
export function sha256(value){
  const bytes=Buffer.isBuffer(value)?value:Buffer.from(typeof value==="string"?value:canonical(value));
  return crypto.createHash("sha256").update(bytes).digest("hex");
}
function relative(file,label){
  assert(typeof file==="string"&&file.trim(),label+" path is required.");
  const value=file.replace(/\\/g,"/");
  assert(!path.posix.isAbsolute(value)&&!value.split("/").some(part=>part===".."||part==="."),label+" path must remain repository-relative.");
  return value;
}
function normalizeDependencies(items){
  assert(Array.isArray(items)&&items.length>0,"A dependency digest list is required.");
  const seen=new Set();
  return items.map(item=>{
    const file=relative(item?.path,"Dependency");
    assert(!seen.has(file),"Duplicate dependency path: "+file);seen.add(file);
    return {path:file,sha256:digest(item.sha256,"Dependency "+file)};
  }).sort((a,b)=>a.path.localeCompare(b.path));
}
function normalizeViewports(items){
  assert(Array.isArray(items),"Viewport specifications must be an array.");
  const seen=new Set();
  return items.map(item=>{
    assert(item&&typeof item.id==="string"&&item.id,"Viewport ID is required.");
    assert(!seen.has(item.id),"Duplicate viewport ID: "+item.id);seen.add(item.id);
    assert(POSITIVE_INT(item.width)&&POSITIVE_INT(item.height),"Viewport dimensions must be positive integers.");
    assert(Number.isFinite(Number(item.dpr))&&Number(item.dpr)>0,"Viewport DPR must be positive.");
    return {id:item.id,width:Number(item.width),height:Number(item.height),dpr:Number(item.dpr)};
  }).sort((a,b)=>a.id.localeCompare(b.id));
}
function normalizeSkills(items){
  assert(Array.isArray(items),"Skill source list must be an array.");
  const seen=new Set();
  return items.map(item=>{
    assert(typeof item.id==="string"&&item.id,"Skill ID is required.");
    assert(!seen.has(item.id),"Duplicate Skill source: "+item.id);seen.add(item.id);
    return {id:item.id,source_sha256:digest(item.source_sha256,"Skill "+item.id)};
  }).sort((a,b)=>a.id.localeCompare(b.id));
}
export function buildValidityFingerprint({scenario,validity}){
  assert(scenario&&typeof scenario.id==="string"&&scenario.id,"Scenario ID is required.");
  const scenarioDefinition={
    id:scenario.id,route_id:scenario.route_id,role:scenario.role,module:scenario.module,state:scenario.state,
    fixture_id:scenario.fixture_id,test_file:relative(scenario.test_file,"Test"),test_name:scenario.test_name,
    evidence_kind:scenario.evidence_kind||"visual"
  };
  for(const key of ["route_id","role","module","state","fixture_id","test_name"])assert(scenarioDefinition[key], "Scenario "+key+" is required.");
  const runtime={
    os:String(validity.runtime?.os||""),architecture:String(validity.runtime?.architecture||""),
    node_version:String(validity.runtime?.node_version||""),playwright_version:String(validity.runtime?.playwright_version||""),
    browser_name:String(validity.runtime?.browser_name||"chromium"),browser_version:String(validity.runtime?.browser_version||""),
    browser_revision:String(validity.runtime?.browser_revision||"")
  };
  for(const [key,value] of Object.entries(runtime))assert(value,key+" is required in runtime fingerprint.");
  const normalized={
    registry_scenario_sha256:digest(validity.registry_scenario_sha256,"Scenario registry definition"),
    route_definition_sha256:digest(validity.route_definition_sha256,"Route definition"),
    fixture_sha256:digest(validity.fixture_sha256,"Fixture"),
    dist_sha256:digest(validity.dist_sha256,"Tested dist"),
    dependencies:normalizeDependencies(validity.dependencies),
    viewports:normalizeViewports(validity.viewports||[]),
    runtime,skills:normalizeSkills(validity.skills||[])
  };
  return {scenario:scenarioDefinition,validity:normalized,fingerprint:sha256({scenario:scenarioDefinition,validity:normalized})};
}
function producerIdentity(value,label){
  assert(value&&typeof value.repository==="string"&&value.repository.includes("/"),label+" repository is required.");
  assert(POSITIVE_INT(value.run_id)&&POSITIVE_INT(value.run_attempt)&&POSITIVE_INT(value.job_id),label+" run, attempt and job IDs must be positive integers.");
  assert(typeof value.job_name==="string"&&value.job_name,label+" job name is required.");
  return {
    repository:value.repository,sha256:sourceSha(value.sha256,label+" source SHA"),
    run_id:Number(value.run_id),run_number:POSITIVE_INT(value.run_number)?Number(value.run_number):null,
    run_attempt:Number(value.run_attempt),job_name:value.job_name,job_id:Number(value.job_id)
  };
}
function artifactIdentity(value,label,expectedProducer){
  assert(value&&POSITIVE_INT(value.id),label+" artifact ID must be a positive integer.");
  assert(typeof value.name==="string"&&value.name,label+" artifact name is required.");
  const expires=Date.parse(value.expires_at||"");
  assert(Number.isFinite(expires),label+" artifact expiration timestamp is required.");
  const producer=producerIdentity(value.producer,label);
  assert(canonical(producer)===canonical(expectedProducer),label+" producer does not match the source run/job.");
  const normalized={id:Number(value.id),name:value.name,digest:"sha256:"+digest(value.digest,label+" artifact archive digest"),expires_at:new Date(expires).toISOString(),producer};
  if(value.content_sha256!==undefined&&value.content_sha256!==null)normalized.content_sha256=digest(value.content_sha256,label+" content digest");
  return normalized;
}
function assertSameRunProducer(source,producer,label){
  for(const key of ["repository","sha256","run_id","run_number","run_attempt"]){
    assert(source[key]===producer[key],label+" must belong to the same repository, commit, run and attempt as App Quality.");
  }
  assert(["app-build","app-quality"].includes(producer.job_name),label+" producer must be app-build or a legacy app-quality producer.");
}
function scenarioEvidence(scenario){
  assert(scenario.status==="PASSED_CLEAN","Only PASSED_CLEAN scenarios can become baselines.");
  assert(scenario.execution?.status==="PASSED_CLEAN","Execution status must be PASSED_CLEAN.");
  assert(scenario.execution.retry_count===0,"A retry cannot produce clean baseline evidence.");
  assert(Array.isArray(scenario.execution.attempts)&&scenario.execution.attempts.length===1,"Exactly one test attempt is required.");
  assert(scenario.execution.attempts[0].status==="passed","The single attempt must pass.");
  if(scenario.evidence_kind==="functional-dom")return {kind:"functional-dom",screenshots:[]};
  const viewport=scenario.viewport_evidence;
  assert(viewport?.status==="complete","Visual baseline requires complete screenshot coverage.");
  assert(Number(viewport.expected_count)>0&&Number(viewport.actual_count)===Number(viewport.expected_count),"Every registered viewport screenshot is required.");
  assert(Array.isArray(viewport.files)&&viewport.files.length===Number(viewport.expected_count),"Screenshot inventory is incomplete.");
  const seen=new Set();
  const screenshots=viewport.files.map(file=>{
    assert(typeof file.viewport_id==="string"&&file.viewport_id,"Screenshot viewport ID is required.");
    assert(!seen.has(file.viewport_id),"Duplicate screenshot viewport: "+file.viewport_id);seen.add(file.viewport_id);
    const filePath=relative(file.path,"Screenshot");
    assert(POSITIVE_INT(file.bytes),"Screenshot byte count must be positive.");
    return {viewport_id:file.viewport_id,path:filePath,bytes:Number(file.bytes),sha256:digest(file.sha256,"Screenshot "+filePath)};
  }).sort((a,b)=>a.viewport_id.localeCompare(b.viewport_id));
  return {kind:"visual",screenshots};
}
export function createBaselineEntry({scenario,validity,provenance,artifacts,openFindingIds=[],recordedAt=new Date().toISOString()}){
  assert(Array.isArray(openFindingIds)&&openFindingIds.length===0,"Open findings prevent a clean baseline.");
  const evidence=scenarioEvidence({...scenario,evidence_kind:scenario.evidence_kind||"visual"});
  const fingerprint=buildValidityFingerprint({scenario,validity});
  const expected=fingerprint.validity.viewports.map(item=>item.id).sort();
  const actual=evidence.screenshots.map(item=>item.viewport_id).sort();
  assert(canonical(expected)===canonical(actual),"Screenshot viewport IDs must exactly match the registered viewport/DPR fingerprint.");
  const source=producerIdentity(provenance,"Baseline");
  assert(typeof provenance.branch==="string"&&provenance.branch,"Source branch is required.");
  assert(typeof provenance.workflow==="string"&&provenance.workflow,"Workflow identity is required.");
  const appEvidence=artifactIdentity(artifacts?.app_quality,"App Quality evidence",source);
  const testedDistProducer=producerIdentity(artifacts?.tested_dist?.producer,"Tested dist");
  assertSameRunProducer(source,testedDistProducer,"Tested dist");
  const testedDist=artifactIdentity(artifacts?.tested_dist,"Tested dist",testedDistProducer);
  assert(testedDist.content_sha256,"Tested dist content SHA-256 is required separately from the GitHub artifact archive digest.");
  assert(digest(validity.dist_sha256,"Tested dist content fingerprint")===testedDist.content_sha256,"Fingerprint dist content digest must match the tested dist file inventory; GitHub's ZIP archive digest is tracked separately.");
  const timestamp=Date.parse(recordedAt);
  assert(Number.isFinite(timestamp),"Baseline timestamp is invalid.");
  return {
    schema:BASELINE_MEMORY_SCHEMA,scenario_id:scenario.id,state:"PASSED_CLEAN",fingerprint:fingerprint.fingerprint,
    identity:{repository:source.repository,branch:provenance.branch,source_sha256:source.sha256,run_id:source.run_id,run_number:source.run_number,run_attempt:source.run_attempt,producer_job_name:source.job_name,producer_job_id:source.job_id,workflow:provenance.workflow},
    scenario:fingerprint.scenario,validity:{...fingerprint.validity,registry_snapshot_sha256:validity.registry_snapshot_sha256?digest(validity.registry_snapshot_sha256,"Registry snapshot"):null},
    evidence:{kind:evidence.kind,execution:{status:"PASSED_CLEAN",attempts:1,retry_count:0},screenshots:evidence.screenshots,app_quality_artifact:appEvidence,tested_dist_artifact:testedDist},
    open_finding_ids:[],recorded_at:new Date(timestamp).toISOString()
  };
}
export function validateBaselineEntry(entry){
  assert(entry&&entry.schema===BASELINE_MEMORY_SCHEMA,"Unsupported baseline schema.");
  assert(entry.state==="PASSED_CLEAN","Only PASSED_CLEAN entries can be retained as reusable baselines.");
  const built=buildValidityFingerprint({scenario:entry.scenario,validity:entry.validity});
  assert(built.fingerprint===entry.fingerprint,"Stored fingerprint does not match its validity inputs.");
  assert(entry.evidence?.execution?.status==="PASSED_CLEAN"&&entry.evidence.execution.attempts===1&&entry.evidence.execution.retry_count===0,"Stored execution is not clean.");
  assert(Array.isArray(entry.open_finding_ids)&&entry.open_finding_ids.length===0,"Stored baseline has open findings.");
  const source=producerIdentity({repository:entry.identity.repository,sha256:entry.identity.source_sha256,run_id:entry.identity.run_id,run_number:entry.identity.run_number,run_attempt:entry.identity.run_attempt,job_name:entry.identity.producer_job_name,job_id:entry.identity.producer_job_id},"Baseline");
  artifactIdentity(entry.evidence.app_quality_artifact,"App Quality evidence",source);
  const distProducer=producerIdentity(entry.evidence.tested_dist_artifact?.producer,"Tested dist");
  assertSameRunProducer(source,distProducer,"Stored tested dist");
  const dist=artifactIdentity(entry.evidence.tested_dist_artifact,"Tested dist",distProducer);
  assert(dist.content_sha256,"Stored tested dist content digest is missing.");
  assert(built.validity.dist_sha256===dist.content_sha256,"Stored validity dist content digest does not match its tested file inventory.");
  const reconstructed={
    status:"PASSED_CLEAN",execution:{status:"PASSED_CLEAN",attempts:[{status:"passed"}],retry_count:0},
    evidence_kind:entry.evidence.kind,viewport_evidence:{status:"complete",expected_count:entry.evidence.screenshots.length,actual_count:entry.evidence.screenshots.length,files:entry.evidence.screenshots}
  };
  const ev=scenarioEvidence(reconstructed);
  assert(canonical(ev.screenshots.map(x=>x.viewport_id))===canonical(built.validity.viewports.map(x=>x.id)),"Stored screenshots do not match registered viewport IDs.");
  return true;
}
function artifactFresh(artifact,isAvailable,now){
  if(!isAvailable)return {fresh:false,reason:"artifact-unavailable"};
  const expiry=Date.parse(artifact?.expires_at||"");
  if(!Number.isFinite(expiry)||expiry<=now)return {fresh:false,reason:"artifact-expired"};
  return {fresh:true,reason:null};
}
export function evaluateBaselineReuse(entry,current,{forceFull=false,now=Date.now(),artifactAvailability={},openFindingIds=[]}={}){
  if(forceFull)return {state:"INVALIDATED",reusable:false,reason:"full-audit-forces-execution"};
  if(!entry)return {state:"NOT_RUN",reusable:false,reason:"no-prior-baseline"};
  try{validateBaselineEntry(entry);}catch(error){return {state:"BLOCKED",reusable:false,reason:"invalid-baseline:"+error.message};}
  if(entry.state!=="PASSED_CLEAN")return {state:entry.state,reusable:false,reason:"prior-baseline-not-clean"};
  const findings=[...openFindingIds,...(current?.open_finding_ids||[])];
  if(findings.length)return {state:"REVIEW_REQUIRED",reusable:false,reason:"open-findings:"+findings.join(",")};
  if(entry.evidence.kind==="visual"){
    const images=entry.evidence.screenshots||[];
    const packaged=images.length>0&&images.every(file=>typeof file.memory_path==="string"&&file.memory_path.startsWith("screenshots/"));
    if(!packaged)return {state:"EXPIRED",reusable:false,reason:"baseline-images-not-packaged"};
    if(artifactAvailability.baseline_memory!==true)return {state:"EXPIRED",reusable:false,reason:"baseline-memory-artifact-unavailable"};
  }else{
    const dist=artifactFresh(entry.evidence.tested_dist_artifact,artifactAvailability.tested_dist===true,now);
    if(!dist.fresh)return {state:"EXPIRED",reusable:false,reason:dist.reason};
  }
  if(!current?.scenario||!current?.validity)return {state:"BLOCKED",reusable:false,reason:"current-validity-inputs-missing"};
  let fingerprint;
  try{fingerprint=buildValidityFingerprint({scenario:current.scenario,validity:current.validity}).fingerprint;}
  catch(error){return {state:"BLOCKED",reusable:false,reason:"current-validity-invalid:"+error.message};}
  if(current.scenario.id!==entry.scenario_id)return {state:"BLOCKED",reusable:false,reason:"scenario-id-mismatch"};
  if(fingerprint!==entry.fingerprint)return {state:"INVALIDATED",reusable:false,reason:"validity-fingerprint-changed"};
  return {state:"REUSED_VALID",reusable:true,reason:"all-validity-inputs-and-artifacts-match"};
}
function entryKey(entry){return [entry.scenario_id,entry.fingerprint,entry.identity.run_id,entry.evidence.app_quality_artifact.id].join("\0");}
export function createBaselineIndex(entries=[],generatedAt=new Date().toISOString()){
  assert(Array.isArray(entries),"Baseline index entries must be an array.");
  const seen=new Set();
  for(const entry of entries){validateBaselineEntry(entry);const key=entryKey(entry);assert(!seen.has(key),"Duplicate baseline record.");seen.add(key);}
  const timestamp=Date.parse(generatedAt);assert(Number.isFinite(timestamp),"Index timestamp is invalid.");
  return {schema:BASELINE_MEMORY_SCHEMA,generated_at:new Date(timestamp).toISOString(),entries};
}
export function appendBaselineEntry(index,entry){
  assert(index?.schema===BASELINE_MEMORY_SCHEMA&&Array.isArray(index.entries),"Invalid baseline index.");
  validateBaselineEntry(entry);
  if(index.entries.some(item=>entryKey(item)===entryKey(entry)))return {index,appended:false,replaced:0};
  const retained=index.entries.filter(item=>item.scenario_id!==entry.scenario_id);
  const replaced=index.entries.length-retained.length;
  return {index:createBaselineIndex([...retained,entry]),appended:true,replaced};
}
export function planBaselineReuse({registry,index,currentByScenario,forceFull=false,now=Date.now(),artifactAvailability={}}){
  assert(Array.isArray(registry?.visual_scenarios)&&Array.isArray(registry?.state_coverage),"Visual registry is incomplete.");
  assert(index?.schema===BASELINE_MEMORY_SCHEMA&&Array.isArray(index.entries),"Baseline index is missing or invalid.");
  const scenarios=[...registry.visual_scenarios,...registry.state_coverage];
  const plans=scenarios.map(scenario=>{
    const history=index.entries.filter(entry=>entry.scenario_id===scenario.id).sort((a,b)=>Date.parse(b.recorded_at)-Date.parse(a.recorded_at));
    const current=currentByScenario?.[scenario.id]||null;
    const matches=history.filter(entry=>{
      if(!current?.scenario||!current?.validity)return false;
      try{return buildValidityFingerprint({scenario:current.scenario,validity:current.validity}).fingerprint===entry.fingerprint;}catch{return false;}
    });
    const candidate=matches[0]||history[0]||null;
    const availability=candidate?{
      baseline_memory:artifactAvailability.baseline_memory===true,
      tested_dist:artifactAvailability[candidate.evidence.tested_dist_artifact.id]===true
    }:{};
    const result=evaluateBaselineReuse(candidate,current,{forceFull,now,artifactAvailability:availability});
    return {scenario_id:scenario.id,state:result.state,reusable:result.reusable,reason:result.reason,baseline_run_id:candidate?.identity.run_id||null,baseline_source_sha256:candidate?.identity.source_sha256||null};
  });
  const counts=plans.reduce((acc,item)=>(acc[item.state]=(acc[item.state]||0)+1,acc),{});
  return {schema:BASELINE_MEMORY_SCHEMA,generated_at:new Date(now).toISOString(),force_full:Boolean(forceFull),summary:{scenario_count:plans.length,status_counts:counts,reused_valid:plans.filter(x=>x.state==="REUSED_VALID").length,needs_execution:plans.filter(x=>x.state!=="REUSED_VALID").length},scenarios:plans};
}
