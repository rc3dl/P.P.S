#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import crypto from "node:crypto";

function arg(name, fallback=null){
 const i=process.argv.indexOf("--"+name);
 return i>=0?(process.argv[i+1]??fallback):fallback;
}
function sha256(buffer){return crypto.createHash("sha256").update(buffer).digest("hex");}
function safeRelative(root,relative){
 const base=path.resolve(root),full=path.resolve(base,relative);
 if(full!==base&&!full.startsWith(base+path.sep)) throw new Error("Evidence path escapes root: "+relative);
 return full;
}
function flattenSuites(suites, inheritedFile=null, out=[]){
 for(const suite of suites||[]){
  const file=suite.file||inheritedFile;
  for(const spec of suite.specs||[]){
   out.push({file:spec.file||file,title:spec.title,line:spec.line,tests:spec.tests||[]});
  }
  flattenSuites(suite.suites,file,out);
 }
 return out;
}
function findTest(index, scenario){
 const basename=path.basename(scenario.test_file||"");
 const matches=index.filter(spec=>path.basename(spec.file||"")===basename&&spec.title===scenario.test_name);
 if(matches.length!==1)return {spec:null,reason:matches.length?"ambiguous-test-registration":"test-not-found"};
 const spec=matches[0];
 if(spec.tests.length!==1)return {spec,reason:"test-instance-count-"+spec.tests.length};
 return {spec,reason:null};
}
function testOutcome(spec){
 if(!spec)return {status:"NOT_RUN",attempts:[],retry_count:0};
 const test=spec.tests[0];
 const results=test.results||[];
 const attempts=results.map(r=>({status:r.status||"unknown",duration_ms:r.duration??null,worker_index:r.workerIndex??null,parallel_index:r.parallelIndex??null}));
 const retryCount=Math.max(0,results.length-1);
 if(!results.length)return {status:"NOT_RUN",attempts,retry_count:0};
 const last=results.at(-1).status;
 if(last==="skipped"||test.status==="skipped")return {status:"BLOCKED",attempts,retry_count:retryCount};
 if(last!=="passed")return {status:"FAILED",attempts,retry_count:retryCount};
 if(retryCount>0)return {status:"REVIEW_REQUIRED",attempts,retry_count:retryCount,reason:"Test passed only after a retry; not clean evidence."};
 return {status:"PASSED_CLEAN",attempts,retry_count:0};
}
function screenshotEvidence(root,captureName,viewports){
 const evidence=[];
 for(const viewport of viewports){
  const relative=captureName+"-"+viewport.name+".png";
  const full=safeRelative(root,relative);
  if(!fs.existsSync(full))return {status:"missing",files:evidence,missing:relative};
  const st=fs.statSync(full);
  if(!st.isFile()||st.size===0)return {status:"invalid",files:evidence,missing:relative};
  const bytes=fs.readFileSync(full);
  evidence.push({path:relative,bytes:st.size,sha256:sha256(bytes),viewport_id:viewport.id,width:viewport.width,height:viewport.height,kind:viewport.width===320?"stress-screenshot":"reference-screenshot"});
 }
 return {status:"complete",files:evidence,missing:null};
}
export function collectCoverage({registry,results,resultsPresent=true,screenshotRoot,repository,sha,runId,runNumber,runAttempt,jobName,jobId,workflow,artifactName,registrySha256=null}){
 const specs=flattenSuites(resultsPresent?results.suites:[]);
 const viewportById=new Map([...registry.reference_viewports,...registry.stress_viewports].map(v=>[v.id,v]));
 const scenarios=[];
 for(const source of registry.visual_scenarios||[]){
  const found=findTest(specs,source);
  const execution=testOutcome(found.spec);
  const viewports=[
   ...(source.viewport_ids||[]).map(id=>viewportById.get(id)).filter(Boolean),
   ...(source.stress_viewport_ids||[]).map(id=>viewportById.get(id)).filter(Boolean)
  ];
  const screenshots=source.capture_name?screenshotEvidence(screenshotRoot,source.capture_name,viewports):{status:"missing",files:[],missing:"capture_name-not-registered"};
  let status=execution.status;
  if(status==="PASSED_CLEAN"&&screenshots.status!=="complete")status="REVIEW_REQUIRED";
  if(found.reason&&status==="NOT_RUN")status="NOT_RUN";
  scenarios.push({
   id:source.id,route_id:source.route_id,role:source.role,module:source.module,state:source.state,fixture_id:source.fixture_id,
   registration_status:"registered",status,test_file:source.test_file,test_name:source.test_name,capture_name:source.capture_name,
   execution:{...execution,file:found.spec?.file||null,line:found.spec?.line??null},
   viewport_evidence:{reference_count:source.viewport_ids?.length||0,stress_count:source.stress_viewport_ids?.length||0,expected_count:viewports.length,actual_count:screenshots.files.length,status:screenshots.status,missing:screenshots.missing,files:screenshots.files}
  });
 }
 for(const source of registry.state_coverage||[]){
  const found=findTest(specs,source);
  const execution=testOutcome(found.spec);
  scenarios.push({
   id:source.id,route_id:source.route_id,role:source.role,module:source.module,state:source.state,fixture_id:source.fixture_id,
   registration_status:"registered",status:execution.status,test_file:source.test_file,test_name:source.test_name,
   execution:{...execution,file:found.spec?.file||null,line:found.spec?.line??null},
   evidence_kind:"functional-dom"
  });
 }
 const counts=scenarios.reduce((acc,item)=>(acc[item.status]=(acc[item.status]||0)+1,acc),{});
 const failed=scenarios.filter(x=>["FAILED","REVIEW_REQUIRED","BLOCKED"].includes(x.status));
 return {
  schema:1,generated_at:new Date().toISOString(),
  identity:{repository,sha,run_id:Number(runId)||null,run_number:Number(runNumber)||null,run_attempt:Number(runAttempt)||null,job_name:jobName,job_id:Number(jobId)||null,workflow,artifact_name:artifactName||null},
  source:{
   registry_sha256:registrySha256||sha256(Buffer.from(JSON.stringify(registry))),
   results_present:resultsPresent,
   results_stats:results?.stats||null,
   test_spec_count:specs.length,
   test_attempt_count:specs.reduce((n,s)=>n+s.tests.length,0)
  },
  summary:{
   visual_scenario_count:(registry.visual_scenarios||[]).length,
   state_scenario_count:(registry.state_coverage||[]).length,
   total_scenario_count:scenarios.length,
   status_counts:counts,
   reference_viewport_count:registry.reference_viewports.length,
   stress_viewport_count:registry.stress_viewports.length,
   passed_clean:scenarios.filter(s=>s.status==="PASSED_CLEAN").length,
   requires_review_or_blocked:failed.length
  },
  completion_status:!resultsPresent?"NOT_RUN":failed.length?"REVIEW_REQUIRED":scenarios.every(s=>s.status==="PASSED_CLEAN")?"PASSED_CLEAN":"INCOMPLETE",
  scenarios,
  notes:[
   "A source-file/test-name reference is registration only; this report is based on the actual Playwright JSON test instances.",
   "PASSED_CLEAN requires one successful attempt, zero retries, and all exact full-page screenshots for the scenario's eight reference and one stress viewport.",
   "State scenarios are functional DOM evidence, not visual screenshots, human visual inspection, motion review, physical-device checks, or live Supabase verification.",
   "The artifact ID and digest of this report's enclosing job-evidence artifact are attached later in the persistent baseline index after GitHub reports the completed artifact identity."
  ]
 };
}
if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
const registryPath=path.resolve(arg("registry",".github/quality/visual-surface-registry.json"));
const resultPath=path.resolve(arg("results","test-results/results.json"));
const screenshotRoot=path.resolve(arg("screenshots","test-results/visual-module-coverage"));
const outDir=path.resolve(arg("out","artifacts/job-evidence/app-quality/visual-coverage"));
const registryBytes=fs.readFileSync(registryPath);
const registry=JSON.parse(registryBytes.toString("utf8"));
const resultsPresent=fs.existsSync(resultPath);
const results=resultsPresent?JSON.parse(fs.readFileSync(resultPath,"utf8")):{suites:[],stats:null};
const report=collectCoverage({
 registry,results,resultsPresent,screenshotRoot,registrySha256:sha256(registryBytes),
 repository:process.env.GITHUB_REPOSITORY||arg("repository","unknown"),
 sha:process.env.GITHUB_SHA||arg("sha","unknown"),
 runId:process.env.GITHUB_RUN_ID||arg("run-id"),
 runNumber:process.env.GITHUB_RUN_NUMBER||arg("run-number"),
 runAttempt:process.env.GITHUB_RUN_ATTEMPT||arg("run-attempt"),
 jobName:process.env.GITHUB_JOB||arg("job-name","app-quality"),
 jobId:process.env.PPS_JOB_ID||arg("job-id"),
 workflow:process.env.GITHUB_WORKFLOW_REF||arg("workflow","unknown"),
 artifactName:arg("artifact-name")
});
fs.mkdirSync(outDir,{recursive:true});
fs.writeFileSync(path.join(outDir,"visual-coverage-evidence.json"),JSON.stringify(report,null,2)+"\n");
const md=[
 "# P.P.S visual coverage execution evidence","",
 "**Completion:** "+report.completion_status,
 "**Identity:** "+report.identity.repository+" @ "+report.identity.sha,
 "**Run:** "+report.identity.run_number+" attempt "+report.identity.run_attempt+" ("+report.identity.run_id+")",
 "**Tests:** "+report.summary.passed_clean+"/"+report.summary.total_scenario_count+" scenarios passed clean",
 "**Viewports:** "+report.summary.reference_viewport_count+" reference + "+report.summary.stress_viewport_count+" stress",
 "",
 "## Status counts",
 ...Object.entries(report.summary.status_counts).map(([status,count])=>"- "+status+": "+count),
 "",
 "## Scenarios requiring attention",
 ...report.scenarios.filter(s=>s.status!=="PASSED_CLEAN").map(s=>"- "+s.id+": "+s.status+" — "+(s.execution?.reason||s.viewport_evidence?.missing||"not executed")),
 "",
 "## Evidence boundaries",
 ...report.notes.map(n=>"- "+n),""
].join("\n");
fs.writeFileSync(path.join(outDir,"visual-coverage-evidence.md"),md);
console.log("P.P.S visual coverage: "+report.completion_status+"; "+report.summary.passed_clean+"/"+report.summary.total_scenario_count+" scenarios clean.");
if(process.argv.includes("--strict")&&report.completion_status!=="PASSED_CLEAN")process.exitCode=1;

}
