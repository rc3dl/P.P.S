#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import {execFileSync} from "node:child_process";
import {createBaselineEntry,sha256} from "./visual-baseline-memory.mjs";

function assert(condition,message){if(!condition)throw new Error(message);}
function readJson(file){return JSON.parse(fs.readFileSync(file,"utf8"));}
function safeRelative(value,label){
  assert(typeof value==="string"&&value.trim(),label+" is required.");
  const normalized=value.replace(/\\/g,"/");
  assert(!path.posix.isAbsolute(normalized)&&!normalized.split("/").some(part=>part===".."||part==="."),label+" must be repository-relative.");
  return normalized;
}
function fileDigest(file){
  const info=fs.lstatSync(file);
  assert(info.isFile()&&!info.isSymbolicLink(),"Dependency must be a regular file: "+file);
  return crypto.createHash("sha256").update(fs.readFileSync(file)).digest("hex");
}
function canonical(value){
  if(value===null||typeof value==="string"||typeof value==="boolean")return JSON.stringify(value);
  if(typeof value==="number"){assert(Number.isFinite(value),"Non-finite number in canonical data.");return JSON.stringify(value);}
  if(Array.isArray(value))return "["+value.map(canonical).join(",")+"]";
  assert(value&&typeof value==="object","Unsupported canonical value.");
  return "{"+Object.keys(value).filter(k=>value[k]!==undefined).sort().map(k=>JSON.stringify(k)+":"+canonical(value[k])).join(",")+"}";
}
function treeDigest(root){
  const files=[];
  function visit(directory,relative){
    for(const item of fs.readdirSync(directory,{withFileTypes:true}).sort((a,b)=>a.name.localeCompare(b.name))){
      const absolute=path.join(directory,item.name);
      const rel=relative?relative+"/"+item.name:item.name;
      const stat=fs.lstatSync(absolute);
      assert(!stat.isSymbolicLink(),"Skill evidence contains a symlink: "+rel);
      if(stat.isDirectory())visit(absolute,rel);
      else if(stat.isFile())files.push({path:rel,bytes:stat.size,sha256:fileDigest(absolute)});
      else throw new Error("Skill evidence contains a non-regular entry: "+rel);
    }
  }
  visit(root,"");
  assert(files.length>0,"Skill tree is empty: "+root);
  return sha256(files);
}
function resolveLocalImport(fromFile,specifier,root){
  const raw=specifier.split(/[?#]/,1)[0];
  if(!raw||(!raw.startsWith(".")&&!raw.startsWith("/")))return null;
  const base=raw.startsWith("/")?path.resolve(root,"public",raw.slice(1)):path.resolve(path.dirname(fromFile),raw);
  const candidates=[base,...[".js",".jsx",".mjs",".cjs",".ts",".tsx",".css",".json",".svg",".png",".jpg",".jpeg",".webp",".woff",".woff2"].map(ext=>base+ext),
    path.join(base,"index.js"),path.join(base,"index.jsx"),path.join(base,"index.css")];
  return candidates.find(candidate=>fs.existsSync(candidate)&&fs.lstatSync(candidate).isFile()&&!fs.lstatSync(candidate).isSymbolicLink())||null;
}
function findImports(file,content){
  const results=[];
  const extension=path.extname(file).toLowerCase();
  if(extension===".css"||extension===".scss"){
    const regex=/(?:@import\s+(?:url\()?\s*|url\(\s*)["']?([^"'\)\s;]+)["']?\s*\)?/g;
    for(const match of content.matchAll(regex))results.push(match[1]);
  }else{
    const regex=/(?:\bfrom\s*|\bimport\s*\(|\bimport\s+|\brequire\s*\()\s*["']([^"']+)["']/g;
    for(const match of content.matchAll(regex))results.push(match[1]);
  }
  return [...new Set(results)];
}
function dependencyClosure(root,entryFiles,alwaysFiles){
  const found=new Map(),visiting=new Set();
  function visit(relative){
    const rel=safeRelative(relative,"Dependency");
    if(found.has(rel)||visiting.has(rel))return;
    const absolute=path.resolve(root,rel);
    assert(absolute.startsWith(root+path.sep),"Dependency escaped repository root: "+rel);
    assert(fs.existsSync(absolute),"Declared dependency is missing: "+rel);
    const stat=fs.lstatSync(absolute);
    assert(stat.isFile()&&!stat.isSymbolicLink(),"Dependency is not a regular file: "+rel);
    const content=fs.readFileSync(absolute);
    visiting.add(rel);
    const imports=findImports(absolute,content.toString("utf8"));
    for(const specifier of imports){
      const resolved=resolveLocalImport(absolute,specifier,root);
      if(resolved)visit(path.relative(root,resolved).split(path.sep).join("/"));
      else if(specifier.startsWith(".")||specifier.startsWith("/")){
        throw new Error("Cannot resolve local dependency "+specifier+" from "+rel);
      }
    }
    visiting.delete(rel);
    found.set(rel,{path:rel,sha256:crypto.createHash("sha256").update(content).digest("hex")});
  }
  for(const rel of [...entryFiles,...alwaysFiles])visit(rel);
  return [...found.values()].sort((a,b)=>a.path.localeCompare(b.path));
}
function artifactExpiry(indexArtifactList,artifact){
  const metadata=indexArtifactList.find(item=>Number(item.id)===Number(artifact?.id));
  assert(metadata,"Artifact ID is absent from the run artifact inventory: "+String(artifact?.id));
  assert(metadata.expired!==true,"Artifact is expired: "+String(artifact?.name));
  assert(metadata.digest===artifact.digest,"Artifact digest differs from the run artifact inventory.");
  assert(metadata.name===artifact.name,"Artifact name differs from the run artifact inventory.");
  assert(metadata.expires_at,"Artifact expiration is not recorded.");
  return metadata.expires_at;
}
function validateRunIdentity(index,appProvenance){
  const identity=index.identity||{};
  for(const [key,value] of Object.entries({
    repository:appProvenance.repository,
    commit_sha:appProvenance.commit_sha,
    run_id:appProvenance.run_id,
    run_number:appProvenance.run_number,
    latest_run_attempt:appProvenance.run_attempt
  }))assert(String(identity[key])===String(value), "Evidence index and App Quality provenance mismatch: "+key);
  assert(appProvenance.job_name==="app-quality","Visual baseline producer must be app-quality.");
  assert(appProvenance.artifact_role==="job-evidence","App Quality producer artifact role is invalid.");
  assert(["impact","full"].includes(identity.suite),"Audit suite is not explicit.");
}
export function buildRuntime(results,telemetry){
  const browserIdentity=results.config?.metadata?.ppsRuntime||null;
  assert(browserIdentity&&typeof browserIdentity==="object","Playwright did not record the actual Chromium runtime identity.");
  const browserVersion=String(browserIdentity.chromium_version||"").trim();
  const browserRevision=String(browserIdentity.chromium_revision||"").trim();
  const recordedPlaywrightVersion=String(browserIdentity.playwright_version||"").trim();
  assert(browserVersion&&browserRevision&&recordedPlaywrightVersion,"Chromium version, Playwright version, or pinned Chromium revision is missing from Playwright runtime metadata.");
  const appEvent=telemetry.find(item=>item.resource==="application-build"&&item.versions?.node)||telemetry.find(item=>item.logical_consumer==="app-quality"&&item.versions?.node);
  assert(appEvent,"App Quality runtime telemetry is missing.");
  const nodeVersion=String(appEvent.versions.node||"").trim();
  const platform=String(appEvent.versions.platform||"");
  const arch=String(appEvent.runner_arch||"").toLowerCase();
  const os=String(appEvent.runner_image_os||appEvent.runner_os||"");
  assert(nodeVersion&&platform&&arch&&os,"App Quality runtime identity is incomplete.");
  const playwrightVersion=String(results.config?.version||"");
  assert(playwrightVersion&&playwrightVersion===recordedPlaywrightVersion,"Recorded Playwright version does not match test-results.json.");
  return {
    os:os+"; "+platform,architecture:arch,node_version:nodeVersion,
    playwright_version:playwrightVersion,browser_name:"chromium",
    browser_version:browserVersion,browser_revision:browserRevision
  };
}
function normalizedScreenshotRoot(file){
  const relative=safeRelative(file.path,"Screenshot");
  return path.join("test-results","visual-module-coverage",relative);
}
export function buildBaselineIndex({evidenceRoot,registry,repositoryRoot=process.cwd(),generatedAt=new Date().toISOString()}){
  const root=path.resolve(repositoryRoot);
  const evidence=path.resolve(evidenceRoot);
  const sourceIndexPath=path.join(evidence,"audit-evidence-index.json");
  assert(fs.existsSync(sourceIndexPath),"Collected raw audit-evidence-index.json is missing.");
  const auditIndex=readJson(sourceIndexPath);
  const identity=auditIndex.identity||{};
  const appJob=auditIndex.jobs?.["app-quality"];
  const appBuildJob=auditIndex.jobs?.["app-build"];
  const skillJob=auditIndex.jobs?.["skills-integrity"];
  const probeJob=auditIndex.jobs?.["skills-probes"];
  const decisions=[];
  const entries=[];
  const summary={
    registered_visual_scenarios:registry.visual_scenarios.length,
    registered_state_scenarios:registry.state_coverage.length,
    evidence_scenarios:0,baseline_entries_created:0,review_required:0,blocked:0,
    missing_or_not_run:0,skipped_from_baseline:0
  };
  const appRoot=path.join(evidence,"units","app-quality","artifacts","job-evidence");
  const appBuildRoot=path.join(evidence,"units","app-build","artifacts","job-evidence");
  const distRoot=path.join(evidence,"units","app-build","artifacts","tested-application-build");
  const bundleRoot=path.join(evidence,"units","skills-integrity","artifacts","skills-installation-bundle");
  const coveragePath=path.join(appRoot,"visual-coverage","visual-coverage-evidence.json");
  const appProvenancePath=path.join(appRoot,"artifact-provenance.json");
  const distProvenancePath=path.join(distRoot,"artifact-provenance.json");
  const visualReviewPath=path.join(evidence,"units","skills-probes","artifacts","job-evidence","visual-review","summary.json");
  if(!appJob||appJob.conclusion!=="success"||appJob.evidence_validation?.status!=="verified"||
     !appBuildJob||appBuildJob.conclusion!=="success"||appBuildJob.evidence_validation?.status!=="verified"||appBuildJob.role_artifact_validation?.status!=="verified"||
     !fs.existsSync(coveragePath)||!fs.existsSync(appProvenancePath)||!fs.existsSync(distProvenancePath)||
     !fs.existsSync(visualReviewPath)){
    const all=[...registry.visual_scenarios,...registry.state_coverage];
    for(const scenario of all){summary.evidence_scenarios++;summary.blocked++;decisions.push({scenario_id:scenario.id,state:"BLOCKED",reason:"verified App Quality, tested dist, or current Design Taste evidence is unavailable"});}
    return {schema:1,generated_at:generatedAt,identity:{repository:identity.repository,branch:identity.ref,source_sha256:identity.commit_sha,run_id:identity.run_id,run_number:identity.run_number,run_attempt:identity.latest_run_attempt,workflow_file:identity.workflow_file,workflow_ref:identity.workflow_ref,workflow_blob_sha:identity.workflow_blob_sha,suite:identity.suite,diagnostic_only:identity.diagnostic_only,complete_audit:identity.suite==="full"&&identity.diagnostic_only===false},summary,entries,scenario_decisions:decisions,notes:["No baseline was created because current App Quality, exact tested dist, or Design Taste evidence failed provenance/availability checks."]};
  }
  const coverage=readJson(coveragePath);
  const appProvenance=readJson(appProvenancePath);
  const distProvenance=readJson(distProvenancePath);
  validateRunIdentity(auditIndex,appProvenance);
  const probeEvidence=probeJob?.evidence_validation?.status==="verified";
  assert(probeEvidence,"Skills Probes evidence must have verified producer provenance before visual findings can be mapped.");
  const visualReview=readJson(visualReviewPath);
  const skillManifest=readJson(path.join(bundleRoot,"manifest.json"));
  assert(skillJob?.conclusion==="success"&&skillJob.evidence_validation?.status==="verified"&&skillJob.role_artifact_validation?.status==="verified","Pinned Skill bundle must be verified.");
  const results=readJson(path.join(appRoot,"test-results","results.json"));
  const telemetry=[appRoot,appBuildRoot].flatMap(jobRoot=>{const file=path.join(jobRoot,"resource-telemetry.jsonl");return fs.existsSync(file)?fs.readFileSync(file,"utf8").split(/\r?\n/).filter(Boolean).map(line=>JSON.parse(line)):[];});
  let runtime=null;
  let runtimeBlocker=null;
  try{runtime=buildRuntime(results,telemetry);}
  catch(error){runtimeBlocker=error.message;}
  const distInventory=(distProvenance.files||[]).filter(file=>file.path.startsWith("dist/")).map(file=>{
    const rel=safeRelative(file.path.slice("dist/".length),"Dist file");
    const absolute=path.join(distRoot,"dist",rel);
    assert(fs.existsSync(absolute),"Tested dist file is missing: "+rel);
    const bytes=fs.statSync(absolute).size;
    const hash=fileDigest(absolute);
    assert(bytes===file.bytes&&hash===file.sha256,"Tested dist inventory does not match its artifact provenance: "+rel);
    return {path:rel,bytes,sha256:hash};
  }).sort((a,b)=>a.path.localeCompare(b.path));
  assert(distInventory.length>0,"Tested dist inventory is empty.");
  const distContentSha=sha256(distInventory);
  const artifactIndex=auditIndex.artifacts||[];
  const evidenceArtifact=appJob.evidence_artifact;
  const distArtifact=appBuildJob.role_artifact;
  const evidenceExpiry=artifactExpiry(artifactIndex,evidenceArtifact);
  const distExpiry=artifactExpiry(artifactIndex,distArtifact);
  const appProducer={
    repository:appProvenance.repository,sha256:appProvenance.commit_sha,
    run_id:appProvenance.run_id,run_number:appProvenance.run_number,
    run_attempt:appProvenance.run_attempt,job_name:"app-quality",job_id:appProvenance.job_id
  };
  const buildProvenance=readJson(path.join(appBuildRoot,"artifact-provenance.json"));
  const buildProducer={
    repository:buildProvenance.repository,sha256:buildProvenance.commit_sha,
    run_id:buildProvenance.run_id,run_number:buildProvenance.run_number,
    run_attempt:buildProvenance.run_attempt,job_name:"app-build",job_id:buildProvenance.job_id
  };
  const artifacts={
    app_quality:{
      id:evidenceArtifact.id,name:evidenceArtifact.name,digest:evidenceArtifact.digest,
      expires_at:evidenceExpiry,producer:appProducer
    },
    tested_dist:{
      id:distArtifact.id,name:distArtifact.name,digest:distArtifact.digest,
      content_sha256:distContentSha,expires_at:distExpiry,producer:buildProducer
    }
  };
  const branch=String(identity.ref||"");
  const workflow=String(identity.workflow_ref||"");
  const sourceSha=String(identity.commit_sha||"");
  const sourceIdentity={
    repository:identity.repository,branch,source_sha256:sourceSha,run_id:identity.run_id,
    run_number:identity.run_number,run_attempt:identity.latest_run_attempt,
    workflow_file:identity.workflow_file,workflow_ref:workflow,
    workflow_sha:identity.workflow_sha,workflow_blob_sha:identity.workflow_blob_sha,
    suite:identity.suite,diagnostic_only:identity.diagnostic_only,
    complete_audit:identity.suite==="full"&&identity.diagnostic_only===false
  };
  const sourceEvidence={
    audit_index_sha256:fileDigest(sourceIndexPath),visual_coverage_sha256:fileDigest(coveragePath),
    app_quality_provenance_sha256:fileDigest(appProvenancePath),
    tested_dist_provenance_sha256:fileDigest(distProvenancePath),
    app_build_provenance_sha256:fileDigest(path.join(appBuildRoot,"artifact-provenance.json")),
    visual_review_sha256:fileDigest(visualReviewPath),
    skill_manifest_sha256:fileDigest(path.join(bundleRoot,"manifest.json")),
    app_quality_artifact:{id:evidenceArtifact.id,name:evidenceArtifact.name,digest:evidenceArtifact.digest,expires_at:evidenceExpiry},
    tested_dist_artifact:{id:distArtifact.id,name:distArtifact.name,digest:distArtifact.digest,content_sha256:distContentSha,expires_at:distExpiry,producer:buildProducer},
    skills_probe_artifact:probeJob.evidence_artifact||null
  };
  if(runtimeBlocker){
    const all=[...registry.visual_scenarios,...registry.state_coverage];
    for(const scenario of all){
      summary.evidence_scenarios++;summary.blocked++;
      decisions.push({scenario_id:scenario.id,state:"BLOCKED",reason:"Actual browser/runtime fingerprint unavailable: "+runtimeBlocker});
    }
    return {
      schema:1,generated_at:generatedAt,identity:sourceIdentity,summary,entries,
      scenario_decisions:decisions,source_evidence:sourceEvidence,
      notes:[
        "No baseline was created because Playwright did not record the actual Chromium version and pinned browser revision.",
        "This is a fail-closed verification blocker, not evidence that browser tests failed.",
        "The exact App Quality execution evidence and app-build dist provenance were verified and retained."
      ]
    };
  }
  const routes=new Map(registry.routes.map(route=>[route.id,route]));
  const fixtures=new Map(registry.fixtures.map(fixture=>[fixture.id,fixture]));
  const viewports=new Map([...registry.reference_viewports,...registry.stress_viewports].map(viewport=>[viewport.id,viewport]));
  const registryRecords=new Map([...registry.visual_scenarios,...registry.state_coverage].map(item=>[item.id,item]));
  const coverageRecords=new Map(coverage.scenarios.map(item=>[item.id,item]));
  const humanFindings=(visualReview.items||[]).filter(item=>item.classification==="needs-human-review"||item.classification==="measurement-required");
  const humanFindingIds=humanFindings.map((item,index)=>"DESIGN-TASTE-"+String(item.viewport)+"-"+item.check+"-"+String(index+1));
  const sourceFiles=visualReview.items||[];
  const globalReviewPresent=visualReview.source_preservation?.raw_reports_preserved===true&&visualReview.native_layout_contract?.status==="passed";
  assert(globalReviewPresent,"Visual review evidence is incomplete or raw reports were not preserved.");
  const permanentDependencies=[
    "package.json","package-lock.json","playwright.config.js",
    ".github/scripts/collect-visual-coverage-evidence.mjs",
    ".github/scripts/visual-baseline-memory.mjs",
    ".github/scripts/build-visual-baseline-index.mjs",
    ".github/scripts/visual-findings-review.mjs"
  ];
  const skillById=new Map(skillManifest.skills.map(skill=>[skill.id,skill]));
  const appCoverage=new Map(coverage.scenarios.map(item=>[item.id,item]));
  const all=[...registry.visual_scenarios,...registry.state_coverage];
  for(const registered of all){
    summary.evidence_scenarios++;
    const measured=appCoverage.get(registered.id);
    if(!measured){summary.missing_or_not_run++;summary.blocked++;decisions.push({scenario_id:registered.id,state:"NOT_RUN",reason:"No matching App Quality execution evidence."});continue;}
    if(measured.status!=="PASSED_CLEAN"||measured.execution?.status!=="PASSED_CLEAN"||
       measured.execution?.retry_count!==0||measured.execution?.attempts?.length!==1||
       measured.execution.attempts[0].status!=="passed"){
      summary.missing_or_not_run++;summary.blocked++;decisions.push({scenario_id:registered.id,state:measured.status||"BLOCKED",reason:"Scenario was not a single-attempt PASSED_CLEAN execution."});continue;
    }
    const route=routes.get(registered.route_id);
    const fixture=fixtures.get(registered.fixture_id);
    if(!route||!fixture){summary.blocked++;decisions.push({scenario_id:registered.id,state:"BLOCKED",reason:"Route or fixture definition is not registered."});continue;}
    const routeRole={
      route,access:registry.route_role_matrix?.[registered.route_id]?.[registered.role]||null,
      admin_module_access:registry.adminModuleAccess?.[registered.role]||null
    };
    const isVisual=registry.visual_scenarios.some(item=>item.id===registered.id);
    const skills=registered.skill_ids||[];
    const findingMatches=isVisual&&registered.route_id==="home"?humanFindingIds:[];
    if(findingMatches.length){
      summary.review_required++;decisions.push({scenario_id:registered.id,state:"REVIEW_REQUIRED",reason:"Open Design Taste human-review/measurement findings map to the home surface.",finding_ids:findingMatches});continue;
    }
    if(!isVisual&&!Array.isArray(registered.source_files)){
      summary.blocked++;decisions.push({scenario_id:registered.id,state:"BLOCKED",reason:"State coverage does not yet declare source_files; safe dependency closure cannot be established."});continue;
    }
    if(!isVisual&&!registered.source_files.length){
      summary.blocked++;decisions.push({scenario_id:registered.id,state:"BLOCKED",reason:"State coverage source_files is empty."});continue;
    }
    const skillSources=[];
    let missingSkill=null;
    for(const skillId of skills){
      const manifestSkill=skillById.get(skillId);
      const skillDirectory=path.join(bundleRoot,"skills",skillId);
      if(!manifestSkill||!fs.existsSync(skillDirectory)||!fs.statSync(skillDirectory).isDirectory()){missingSkill=skillId;break;}
      skillSources.push({id:skillId,source_sha256:treeDigest(skillDirectory)});
    }
    if(missingSkill){summary.blocked++;decisions.push({scenario_id:registered.id,state:"BLOCKED",reason:"Required verified Skill source is missing: "+missingSkill});continue;}
    const directSources=[...(registered.source_files||[]),registered.test_file];
    const dependencies=dependencyClosure(root,directSources,permanentDependencies);
    const viewportIds=isVisual?[...(registered.viewport_ids||[]),...(registered.stress_viewport_ids||[])]:[];
    const viewportSpecs=viewportIds.map(id=>{
      const viewport=viewports.get(id);
      assert(viewport,"Scenario references an unregistered viewport: "+id);
      return {id,width:viewport.width,height:viewport.height,dpr:viewport.dpr};
    });
    let screenshots=[];
    let viewportEvidence=null;
    if(isVisual){
      viewportEvidence=measured.viewport_evidence;
      assert(viewportEvidence?.status==="complete","Visual coverage evidence is not complete.");
      const expected=viewportIds.slice().sort();
      const actual=(viewportEvidence.files||[]).map(item=>item.viewport_id).sort();
      assert(canonical(expected)===canonical(actual),"Captured viewport IDs do not match registered reference/stress viewports: "+registered.id);
      screenshots=viewportEvidence.files.map(file=>{
        const rel=normalizedScreenshotRoot(file);
        const absolute=path.join(appRoot,rel);
        assert(fs.existsSync(absolute),"Screenshot file is missing: "+rel);
        const stat=fs.statSync(absolute),hash=fileDigest(absolute);
        assert(stat.size===file.bytes&&hash===file.sha256,"Screenshot does not match its recorded SHA/size: "+rel);
        return {...file,path:rel};
      });
    }
    const evidenceScenario={
      ...registered,
      ...measured,
      evidence_kind:isVisual?"visual":"functional-dom",
      viewport_evidence:isVisual?{status:"complete",expected_count:screenshots.length,actual_count:screenshots.length,files:screenshots}:null
    };
    const validity={
      registry_scenario_sha256:sha256(registered),route_definition_sha256:sha256(routeRole),
      fixture_sha256:sha256({fixture,fixture_id:registered.fixture_id,test_file:registered.test_file}),
      dist_sha256:distContentSha,dependencies,viewports:viewportSpecs,runtime,skills:skillSources
    };
    const entry=createBaselineEntry({
      scenario:evidenceScenario,validity,provenance:{
        ...appProducer,branch,workflow
      },artifacts,openFindingIds:[]
    });
    entry.audit_context={
      suite:identity.suite,diagnostic_only:identity.diagnostic_only===true,
      complete_audit:identity.suite==="full"&&identity.diagnostic_only===false,
      design_review_findings:humanFindings.length,
      design_review_open_for_scenario:0
    };
    entries.push(entry);
    summary.baseline_entries_created++;
    decisions.push({scenario_id:registered.id,state:"BASELINE_STORED",fingerprint:entry.fingerprint,reason:"Single clean Playwright pass, exact source/fixture/Skill/browser/build dependencies, verified dist and artifact provenance."});
  }
  return {
    schema:1,generated_at:generatedAt,
    identity:sourceIdentity,
    summary,entries,scenario_decisions:decisions,
    source_evidence:sourceEvidence,
    notes:[
      "Per-scenario records are objective test evidence, not approved design preferences.",
      "The current audit suite and diagnostic_only flag remain attached; an impact run is not a full audit.",
      "Scenarios with open Design Taste human-review/measurement observations remain REVIEW_REQUIRED.",
      "Functional state scenarios without registered source_files remain BLOCKED for reuse until their dependency graph is declared.",
      "This index is storage only. It does not cause Playwright tests or semantic review steps to be skipped."
    ]
  };
}
function arg(name,fallback=null){
  const i=process.argv.indexOf(name);
  return i>=0?process.argv[i+1]??fallback:fallback;
}
if(process.argv[1]&&path.resolve(process.argv[1])===path.resolve(new URL(import.meta.url).pathname)){
  const evidenceRoot=arg("--evidence-root","artifacts/raw-evidence");
  const registryPath=arg("--registry",".github/quality/visual-surface-registry.json");
  const out=arg("--out","artifacts/final-review/visual-baseline-memory/current-index.json");
  const head=execFileSync("git",["rev-parse","HEAD"],{encoding:"utf8"}).trim();
  const expected=String(process.env.GITHUB_SHA||"").trim();
  assert(!expected||head===expected,"Checked-out HEAD does not match GITHUB_SHA.");
  const report=buildBaselineIndex({evidenceRoot,registry:readJson(registryPath)});
  fs.mkdirSync(path.dirname(out),{recursive:true});
  fs.writeFileSync(out,JSON.stringify(report,null,2)+"\n","utf8");
  console.log("VISUAL_BASELINE_INDEX "+JSON.stringify(report.summary));
  console.log("VISUAL_BASELINE_AUDIT "+JSON.stringify(report.identity));
}
