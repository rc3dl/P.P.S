#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";

const dir="artifacts/skills-audit";
const load=(name)=>{
  const file=path.join(dir,name);
  return fs.existsSync(file)?JSON.parse(fs.readFileSync(file,"utf8")):null;
};
const install=load("skills-install.json");
const verify=load("skills-verification.json");
const probes=load("skill-probes.json");
const gateSimulation=load("gate-simulation.json");
const pkg=JSON.parse(fs.readFileSync("package.json","utf8"));
const sha=process.env.GITHUB_SHA||"unknown";
const repo=process.env.GITHUB_REPOSITORY||"rc3dl/P.P.S";
const runUrl="https://github.com/"+repo+"/actions/runs/"+(process.env.GITHUB_RUN_ID||"unknown");
const summary={
  schema:1,generated_at:new Date().toISOString(),repository:repo,commit_sha:sha,
  workflow_run:runUrl,workflow_name:"P.P.S · Skills and Quality Audit",
  skills_installed:install?.skills_installed??0,skills_verified:verify?.installed_count??0,
  skills_total:verify?.total??10,probe_count:probes?.results?.length??0,
  playwright:pkg.devDependencies?.["@playwright/test"]||null,
  real_candidate_gate_simulation:gateSimulation?.status||"not-run",
  deployment:"not performed; deploy workflow is manual and approval-gated",
  gpt6_review:"pending; GPT-6 must retrieve this artifact and inspect original skill instructions and browser evidence"
};
fs.writeFileSync(path.join(dir,"gpt6-review-manifest.json"),JSON.stringify(summary,null,2)+"\n");
const lines=[
"# P.P.S. — GPT-6 review packet","",
"- Repository: "+repo,
"- Audited commit: "+sha,
"- Workflow run: "+runUrl,
"- Installed Skills: "+summary.skills_installed+"/10",
"- Integrity verified: "+summary.skills_verified+"/10",
"- Node Playwright dependency: "+summary.playwright,
"- Deployment: NOT PERFORMED",
"- Real candidate gate simulation: "+(gateSimulation?.status||"NOT RUN")+" (synthetic approval; no Issue #1 write),",
"- GPT-6 semantic review: PENDING","",
"## Required reading","",
"Read skills-install.json, skills-verification.json, skill-probes.json, and every SKILL.md below before issuing a verdict. Then retrieve the repository tree and source files at the audited commit SHA through the GitHub connector and compare the tested dist with that source. The upstream directories are included byte-for-byte under the artifact _temp/pps-skills/ directory; source commit and per-file SHA-256 records are embedded in the inventory and each SOURCE.json.","",
"## Per-skill source files","",
...(verify?.skills||[]).map(s=>"- "+s.id+" — "+s.repository+"@"+s.commit+" — skills/"+s.id+"/SKILL.md — "+s.status),
"","## Audit areas ChatGPT must assess","",
"- Visual direction: frontend-design, design-taste-frontend, ui-ux-pro-max, impeccable.",
"- Animation: animate, review-animations, improve-animations.",
"- UI/UX, accessibility and responsive: web-design-guidelines, impeccable, ui-ux-pro-max.",
"- React/frontend: vercel-react-best-practices.",
"- Browser testing: webapp-testing plus Chromium/Playwright reports and screenshots.","",
"## Important boundary","",
"GitHub Actions cannot invoke this ChatGPT session. Instruction-only Skills are marked for GPT-6 interpretation rather than falsely reported as executed. Deterministic tools are listed separately with exit codes, output, and any findings. A report containing findings or unavailable reviewers is not automatically approved.","",
"## Approval protocol","",
"After GPT-6 has reviewed the complete evidence and the relevant code for this exact SHA, the repository owner may post the approval JSON specified in Issue #1, inside a comment beginning with the GPT6 approval marker. Do not approve if any required area or Skill is not reviewed or any blocker remains."
];
fs.writeFileSync(path.join(dir,"GPT6-REVIEW-PACKET.md"),lines.join("\n")+"\n");
console.log("GPT-6 review packet generated for "+sha);
