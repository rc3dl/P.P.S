import fs from "node:fs/promises";
import path from "node:path";
import { canonicalId } from "../core/schema.mjs";

const ALLOW=new Set(["skills-install.json","skills-verification.json","candidate-verification.json","gate-simulation.json","pages-artifact-manifest.txt","GPT6-REVIEW-PACKET.md"]);
export const evidenceAdapter={
  id:"evidence",formats:["allowlisted audit JSON/TXT/MD"],reliability:"high",
  capabilities:["Allowlisted audit records and artifact identity discovery"],
  limitations:["Indexes only explicitly allowlisted, text-only audit packet files; no student data, comments, tokens or screenshots."],
  async discover({root,builder,project}) {
    const dir=path.join(root,"artifacts","skills-audit");
    for(const name of [...ALLOW].sort()){
      const full=path.join(dir,name);
      let content;
      try{const st=await fs.lstat(full);if(!st.isFile()||st.isSymbolicLink()||st.size>1024*1024)continue;content=await fs.readFile(full,"utf8");}
      catch{continue;}
      if(/(?:gh[pousr]_[A-Za-z0-9]{20,}|eyJ[A-Za-z0-9_-]{12,}\.|-----BEGIN .*PRIVATE KEY-----)/.test(content)) {
        builder.finding({code:"evidence-secret-pattern",severity:"warning",message:"Evidence excluded due to a secret-like pattern.",source:{path:"artifacts/skills-audit/"+name}});
        continue;
      }
      const fileId=canonicalId(project,"file","artifacts/skills-audit/"+name);
      const state=name==="gate-simulation.json"?"observed":"observed";
      let data=null;
      if(name.endsWith(".json")){try{data=JSON.parse(content);}catch{}}
      if(name==="candidate-verification.json"&&data){
        const audit=builder.addNode({type:"audit",key:"audit:"+data.audit_run_id+":"+data.audit_run_attempt,name:"Candidate verification audit",state:data.status==="verified"?"verified":"observed",source:{path:"artifacts/skills-audit/"+name,adapter:"evidence",rule:"candidate-verification-report"},metadata:{status:data.status,sha:data.commit_sha,repository:data.repository,runId:data.audit_run_id,runAttempt:data.audit_run_attempt,artifactId:data.artifact_id,digest:data.artifact_digest,manifestSha256:data.manifest_sha256}});
        const artifact=builder.addNode({type:"artifact",key:"audit-candidate:"+data.artifact_id,name:data.artifact_name||"Verified candidate artifact",state:data.status==="verified"?"verified":"observed",source:{path:"artifacts/skills-audit/"+name,adapter:"evidence",rule:"candidate-artifact-report"},metadata:{artifactId:data.artifact_id,digest:data.artifact_digest,sha:data.commit_sha,runId:data.audit_run_id,runAttempt:data.audit_run_attempt}});
        builder.addEdge({from:audit.id,to:artifact.id,type:"validates",state:data.status==="verified"?"verified":"observed",source:{path:"artifacts/skills-audit/"+name,adapter:"evidence",rule:"candidate-verification-report"}});
      }
      if(name==="gate-simulation.json"&&data){
        const execution=builder.addNode({type:"execution",key:"gate-simulation:"+data.identity?.run_id+":"+data.identity?.run_attempt,name:"Isolated approval gate simulation",state:data.status==="passed"?"verified":"observed",source:{path:"artifacts/skills-audit/"+name,adapter:"evidence",rule:"isolated-gate-simulation"},metadata:{simulationOnly:true,issue1Modified:data.issue_1_modified===true,deployTriggered:data.deployment_triggered===true,negativeCaseCount:data.negative_case_count,identity:data.identity,limitations:data.limitations||[]}});
        const artifactId=data.identity?.artifact_id;
        const artifact=artifactId?builder.graph.nodes.find(n=>n.type==="artifact"&&n.metadata.artifactId===artifactId):null;
        if(artifact)builder.addEdge({from:execution.id,to:artifact.id,type:"validates",state:"verified",source:{path:"artifacts/skills-audit/"+name,adapter:"evidence",rule:"gate-simulation"}});
        if(data.positive_gate)builder.finding({code:"synthetic-approval-only",severity:"info",message:"Approval simulation is synthetic and does not represent a real owner/GPT approval.",source:{path:"artifacts/skills-audit/"+name}});
      }
      if(name==="skills-verification.json"&&data){
        for(const skill of data.skills||[]){
          const target=builder.graph.nodes.find(n=>n.type==="skill"&&n.name===skill.id);
          if(target){const audit=builder.addNode({type:"audit",key:"skill-verify:"+skill.id+":"+data.generated_at,name:"Skill files integrity: "+skill.id,state:skill.status==="installed-and-integrity-verified"?"verified":"observed",source:{path:"artifacts/skills-audit/"+name,adapter:"evidence",rule:"skills-integrity-report"},metadata:{status:skill.status,integrity:skill.integrity||null}});
            builder.addEdge({from:audit.id,to:target.id,type:"validates",state:skill.status==="installed-and-integrity-verified"?"verified":"observed",source:{path:"artifacts/skills-audit/"+name,adapter:"evidence",rule:"skills-integrity-report"}});}
        }
      }
    }
  }
};
