import { execFile } from "node:child_process";
import { promisify } from "node:util";
const execFileAsync=promisify(execFile);

export const gitAdapter={
  id:"git",formats:[".git"],reliability:"high",
  capabilities:["Current commit, recent history and parent relationships from Git metadata"],
  limitations:["Requires Git metadata and a git executable; uses fixed read-only arguments only."],
  async discover({root,builder,project}) {
    try{
      const {stdout:head}=await execFileAsync("git",["-C",root,"rev-parse","HEAD"],{timeout:5000,maxBuffer:1024*1024});
      const {stdout:log}=await execFileAsync("git",["-C",root,"log","-n","20","--format=%H%x09%P%x09%s"],{timeout:5000,maxBuffer:2*1024*1024});
      const commits=new Map();
      for(const line of log.trim().split(/\r?\n/)){
        const [sha,parents="",subject=""]=line.split("\t");
        if(!/^[a-f0-9]{40,64}$/.test(sha))continue;
        const node=builder.addNode({type:"execution",key:"git:"+sha,name:sha.slice(0,12)+" "+subject.slice(0,100),description:subject,state:sha===head.trim()?"verified":"observed",source:{path:".git",adapter:"git",rule:"git-log-fixed-read-only-command"},metadata:{sha,parents:parents.split(" ").filter(Boolean),kind:"git-commit"}});
        commits.set(sha,node.id);
      }
      const headId=commits.get(head.trim());
      if(headId)builder.addEdge({from:headId,to:builder.addNode({type:"repository",key:context.repository||project,name:context.repository||project,state:"observed",source:{path:".git",adapter:"git",rule:"repository-identity"}}).id,type:"belongs_to",source:{path:".git",adapter:"git",rule:"current-head"}});
      for(const [sha,id] of commits){
        const node=builder.graph.nodes.find(n=>n.id===id);
        for(const parent of node.metadata.parents||[])if(commits.has(parent))builder.addEdge({from:id,to:commits.get(parent),type:"precedes",state:"observed",source:{path:".git",adapter:"git",rule:"git-parent-relationship"}});
      }
    }catch(error){builder.finding({code:"git-metadata-unavailable",severity:"info",message:"Git history discovery unavailable: "+String(error.message||error).slice(0,160),source:{path:".git"}});}
  }
};
