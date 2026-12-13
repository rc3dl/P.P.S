import { execFile } from "node:child_process";
import { promisify } from "node:util";
const execFileAsync=promisify(execFile);

export const gitAdapter={
  id:"git",formats:[".git"],reliability:"high",
  capabilities:["Current commit, recent history and parent relationships from Git metadata"],
  limitations:["Requires Git metadata and a git executable; uses fixed read-only arguments only."],
  async discover({root,builder,project,repository}) {
    try{
      const {stdout:head}=await execFileAsync("git",["-C",root,"rev-parse","HEAD"],{timeout:5000,maxBuffer:1024*1024});
      const {stdout:log}=await execFileAsync("git",["-C",root,"log","-n","20","--format=%H%x09%P%x09%s"],{timeout:5000,maxBuffer:2*1024*1024});
      const {stdout:shallowOutput}=await execFileAsync("git",["-C",root,"rev-parse","--is-shallow-repository"],{timeout:5000,maxBuffer:1024*1024});
      const {stdout:visibleCountOutput}=await execFileAsync("git",["-C",root,"rev-list","--count","HEAD"],{timeout:5000,maxBuffer:1024*1024});
      const shallowCheckout=shallowOutput.trim()==="true";
      const visibleCommitCount=Number(visibleCountOutput.trim())||0;
      const commits=new Map();
      for(const line of log.trim().split(/\r?\n/)){
        const [sha,parents="",subject=""]=line.split("\t");
        if(!/^[a-f0-9]{40,64}$/.test(sha))continue;
        const node=builder.addNode({type:"execution",key:"git:"+sha,name:sha.slice(0,12)+" "+subject.slice(0,100),description:subject,state:sha===head.trim()?"verified":"observed",source:{path:".git",adapter:"git",rule:"git-log-fixed-read-only-command"},metadata:{
          sha,parents:parents.split(" ").filter(Boolean),kind:"git-commit",
          historyWindow:20,historyComplete:!shallowCheckout&&visibleCommitCount<=20,
          shallowCheckout,visibleCommitCount
        }});
        commits.set(sha,node.id);
      }
      const historyComplete=!shallowCheckout&&visibleCommitCount<=20;
      builder.finding({
        code:historyComplete?"git-history-window-complete":"git-history-window-limited",
        severity:historyComplete?"info":"warning",
        message:historyComplete
          ?"All visible repository commits fit inside the 20-commit inspection window."
          :"Git provenance is limited to the latest 20 commits visible in this checkout; it is not a complete repository history.",
        source:{path:".git",adapter:"git",rule:"bounded-log-window"},
        metadata:{requestedWindow:20,observedCommitCount:commits.size,visibleCommitCount,shallowCheckout,historyComplete}
      });
      const unresolvedParents=[];
      for(const [sha,id] of commits) {
        const node=builder.graph.nodes.find(item=>item.id===id);
        for(const parent of node.metadata.parents||[]) {
          if(!commits.has(parent)) unresolvedParents.push({commit:sha,parent});
        }
      }
      if(unresolvedParents.length) builder.finding({
        code:"git-parent-outside-window",severity:"info",
        message:"Some commit parent references are outside the locally available history window.",
        source:{path:".git",adapter:"git",rule:"bounded-parent-resolution"},
        metadata:{count:unresolvedParents.length,examples:unresolvedParents.slice(0,20)}
      });
      const headId=commits.get(head.trim());
      if(headId)builder.addEdge({from:headId,to:builder.addNode({type:"repository",key:repository||project,name:repository||project,state:"observed",source:{path:".git",adapter:"git",rule:"repository-identity"}}).id,type:"belongs_to",source:{path:".git",adapter:"git",rule:"current-head"}});
      for(const [sha,id] of commits){
        const node=builder.graph.nodes.find(n=>n.id===id);
        for(const parent of node.metadata.parents||[])if(commits.has(parent))builder.addEdge({from:commits.get(parent),to:id,type:"precedes",state:"observed",source:{path:".git",adapter:"git",rule:"git-parent-relationship"}});
      }
    }catch(error){builder.finding({code:"git-metadata-unavailable",severity:"info",message:"Git history discovery unavailable: "+String(error.message||error).slice(0,160),source:{path:".git"}});}
  }
};
