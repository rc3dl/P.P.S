#!/usr/bin/env node
import path from "node:path";

const args=process.argv.slice(2);
function option(name,fallback){
  const index=args.indexOf(name);
  return index>=0&&args[index+1]&&!args[index+1].startsWith("--")?args[index+1]:fallback;
}
function requiredInteger(name){
  const value=Number(process.env[name]);
  if(!Number.isSafeInteger(value)||value<1)throw new Error(name+" must be a positive safe integer");
  return value;
}
if(!args.includes("--finalize"))throw new Error("The audit packet generator is invoked only by the finalize-review job.");
if(process.env.PPS_MODULAR_AUDIT!=="true")throw new Error("PPS_MODULAR_AUDIT=true is required for modular evidence finalization.");

const repository=process.env.GITHUB_REPOSITORY;
const sha=process.env.GITHUB_SHA;
const runId=requiredInteger("GITHUB_RUN_ID");
const runNumber=requiredInteger("GITHUB_RUN_NUMBER");
const attempt=requiredInteger("GITHUB_RUN_ATTEMPT");
const event=process.env.GITHUB_EVENT_NAME||"unknown";
const ref=process.env.GITHUB_REF||"unknown";
if(!repository||!/^([0-9a-f]{40})$/i.test(sha||""))throw new Error("Repository and exact 40-character audited SHA are required.");

const evidenceRoot=path.resolve(option("--evidence-root","artifacts/raw-evidence"));
const outputRoot=path.resolve(option("--out-dir","artifacts/final-review"));
const runUrl="https://github.com/"+repository+"/actions/runs/"+runId;
const {generateModularReviewPacket}=await import("./generate-modular-review-packet.mjs");
await generateModularReviewPacket({
  evidenceRoot,outputRoot,repository,sha,runId,runNumber,attempt,event,ref,runUrl
});
