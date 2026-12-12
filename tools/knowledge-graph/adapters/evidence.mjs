import fs from "node:fs/promises";
import path from "node:path";
import { createHash } from "node:crypto";
import { canonicalId } from "../core/schema.mjs";

const ALLOW=new Set(["skills-install.json","skills-verification.json","candidate-verification.json","gate-simulation.json","pages-artifact-manifest.txt","GPT6-REVIEW-PACKET.md","taste-consistency/report.json"]);
export const evidenceAdapter={
  id:"evidence",formats:["allowlisted audit JSON/TXT/MD plus referenced screenshots"],reliability:"high",
  capabilities:["Allowlisted audit records and artifact identity discovery"],
  limitations:["Indexes only allowlisted audit reports and explicitly referenced screenshot hashes; image bytes are not copied into graph metadata. No student data, private comments or secrets."],
  async discover({root,builder,project}) {
    const dir=path.join(root,"artifacts","skills-audit");
    for(const name of [...ALLOW].sort()){
      const full=path.join(dir,name);
      let content;
      try{const st=await fs.lstat(full);if(!st.isFile()||st.isSymbolicLink()||st.size>1024*1024)continue;content=await fs.readFile(full,"utf8");}
      catch{continue;}
      const fileSha256=createHash("sha256").update(content,"utf8").digest("hex");
      if(/(?:gh[pousr]_[A-Za-z0-9]{20,}|eyJ[A-Za-z0-9_-]{12,}\.|-----BEGIN .*PRIVATE KEY-----)/.test(content)) {
        builder.finding({code:"evidence-secret-pattern",severity:"warning",message:"Evidence excluded due to a secret-like pattern.",source:{path:"artifacts/skills-audit/"+name}});
        continue;
      }
      const fileId=canonicalId(project,"file","artifacts/skills-audit/"+name);
      const state=name==="gate-simulation.json"?"observed":"observed";
      let data=null;
      if(name.endsWith(".json")){try{data=JSON.parse(content);}catch{}}
      if(name==="taste-consistency/report.json"&&data){
        const report=builder.addNode({type:"audit",key:"taste-consistency:"+fileSha256,name:"Visual consistency and accessibility probe",
          description:"Static/browser visual report. FAIL/WARN labels are tool findings, not an independent WCAG certification.",state:"observed",
          source:{path:"artifacts/skills-audit/"+name,sha256:fileSha256,adapter:"evidence",rule:"taste-consistency-report"},
          metadata:{counts:data.counts||{},widths:(data.widths||[]).map(x=>x.width),narrowWidth:data.narrow?.width??null,notChecked:Array.isArray(data.notChecked)?data.notChecked.slice(0,30):[]}});
        const groups=[...(data.widths||[]),...(data.narrow?[data.narrow]:[])];
        for(const group of groups){
          const width=Number(group.width)||0;
          for(const [index,item] of (group.findings||[]).entries()){
            const selector=String(item.sel||"").slice(0,300);
            const finding=builder.addNode({type:"finding",key:"taste:"+width+":"+String(item.check||"unknown")+":"+index,
              name:"Visual finding · "+String(item.check||"unknown")+" · "+width+"px",
              description:String(item.msg||"No description supplied by the probe.").slice(0,500),state:"observed",
              source:{path:"artifacts/skills-audit/"+name,sha256:fileSha256,adapter:"evidence",rule:"taste-finding"},
              metadata:{check:String(item.check||"unknown"),toolSeverity:String(item.sev||"INFO"),selector,width,fix:String(item.fix||"").slice(0,500)}});
            builder.addEdge({from:report.id,to:finding.id,type:"contains",state:"observed",source:{path:"artifacts/skills-audit/"+name,adapter:"evidence",rule:"taste-report-finding"}});
            const crop=String(item.crop||"");
            if(!/^[A-Za-z0-9][A-Za-z0-9_.-]*\.(?:png|jpe?g|webp)$/i.test(crop))continue;
            const relative="artifacts/skills-audit/taste-consistency/"+crop;
            const screenshotPath=path.join(dir,"taste-consistency",crop);
            try{
              const stat=await fs.lstat(screenshotPath);
              if(!stat.isFile()||stat.isSymbolicLink()||stat.size>5*1024*1024)continue;
              const bytes=await fs.readFile(screenshotPath);
              const {createHash}=await import("node:crypto");
              const digest=createHash("sha256").update(bytes).digest("hex");
              const screenshot=builder.addNode({type:"evidence",key:"screenshot:"+relative,name:"Visual evidence · "+crop,path:relative,
                state:"observed",source:{path:relative,sha256:digest,adapter:"evidence",rule:"taste-report-crop"},
                metadata:{mediaType:path.extname(crop).toLowerCase(),bytes:stat.size,width}});
              builder.addEdge({from:finding.id,to:screenshot.id,type:"evidenced_by",state:"observed",source:{path:"artifacts/skills-audit/"+name,adapter:"evidence",rule:"finding-screenshot-link"}});
            }catch{}
          }
        }
      }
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
