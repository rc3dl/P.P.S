#!/usr/bin/env node
import fs from "node:fs";
const needs=JSON.parse(process.env.PPS_NEEDS_JSON||"{}");
const suite=process.env.PPS_SUITE||"full";
const required=["security-static","database-contracts","skills-integrity","app-quality","skills-probes","kge-core","graph-explorer"];
const identity={
 repository:process.env.GITHUB_REPOSITORY,commit_sha:process.env.GITHUB_SHA,
 run_id:Number(process.env.GITHUB_RUN_ID),run_number:Number(process.env.GITHUB_RUN_NUMBER),
 latest_run_attempt:Number(process.env.GITHUB_RUN_ATTEMPT),suite,
 event:process.env.GITHUB_EVENT_NAME,ref:process.env.GITHUB_REF,diagnostic_only:suite!=="full"
};
const jobs={};
const attemptJobs=[];
for(const name of required){
 const source=needs[name]||{result:"missing",outputs:{}};
 const output=source.outputs||{};
 const unit={
  job_name:name,job_id:Number(output.producer_job_id)||null,
  run_attempt:Number(output.producer_attempt)||null,
  status:source.result==="success"?"completed":source.result==="skipped"?"skipped":source.result||"missing",
  conclusion:source.result||"missing",
  evidence_artifact:{
   name:output.evidence_artifact_name||null,id:output.evidence_artifact_id||null,
   digest:output.evidence_artifact_digest||null
  },
  provenance:{repository:identity.repository,commit_sha:identity.commit_sha,run_id:identity.run_id,run_number:identity.run_number,
   run_attempt:Number(output.producer_attempt)||null,job_id:Number(output.producer_job_id)||null,job_name:name,
   suite,artifact_role:"job-evidence",artifact_name:output.evidence_artifact_name||null},
  bundle_artifact:output.bundle_artifact_id?{name:output.bundle_artifact_name,id:output.bundle_artifact_id,digest:output.bundle_artifact_digest}:null,
  dist_artifact:output.dist_artifact_id?{name:output.dist_artifact_name,id:output.dist_artifact_id,digest:output.dist_artifact_digest}:null,
  graph_artifact:output.graph_artifact_id?{name:output.graph_artifact_name,id:output.graph_artifact_id,digest:output.graph_artifact_digest}:null
 };
 jobs[name]=unit;
 if(unit.job_id&&unit.run_attempt)attemptJobs.push({name,id:unit.job_id,run_attempt:unit.run_attempt,conclusion:unit.conclusion,status:unit.status});
}
const candidateAttempt=Number(process.env.PPS_CANDIDATE_ATTEMPT)||identity.latest_run_attempt;
const candidateJobId=Number(process.env.PPS_CANDIDATE_JOB_ID)||0;
jobs["candidate-validation"]={
 job_name:"candidate-validation",job_id:candidateJobId,run_attempt:candidateAttempt,
 status:"completed",conclusion:"success",evidence_artifact:null,provenance:null,
 simulation_status:"candidate-verified-before-upload-of-its-own-evidence-artifact"
};
if(candidateJobId)attemptJobs.push({name:"candidate-validation",id:candidateJobId,run_attempt:candidateAttempt,conclusion:"success",status:"completed"});
const index={
 schema:2,simulation_only:true,identity,jobs,attempt_job_records:attemptJobs,
 required_units:required,
 candidate:{
  status:"candidate-validation-in-progress",candidate_artifact_id:null,artifact:null
 },
 candidate_eligible:false
};
fs.mkdirSync("artifacts/skills-audit",{recursive:true});
fs.writeFileSync("artifacts/skills-audit/audit-unit-index.json",JSON.stringify(index,null,2)+"\n","utf8");
console.log("Created pre-candidate unit index; diagnostic_only="+identity.diagnostic_only);
