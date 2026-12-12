export const yamlAdapter={
  id:"yaml",formats:[".yaml",".yml"],reliability:"medium",
  capabilities:["Conservative GitHub Actions YAML job and step inventory"],
  limitations:["Subset parser only; no YAML anchors, custom tags, interpolation evaluation or command execution."],
  discover({file,builder,project,lookup}) {
    if(!file.path.startsWith(".github/workflows/"))return;
    const fileId=lookup.get("file:"+file.path),lines=file.content.split(/\r?\n/);
    const workflowName=(lines.find(x=>/^name:\s*/.test(x))||"").replace(/^name:\s*/,"").replace(/^["']|["']$/g,"")||file.path;
    const workflow=builder.addNode({type:"workflow",key:file.path,name:workflowName,path:file.path,state:"observed",source:{path:file.path,sha256:file.sha256,adapter:"yaml-actions",rule:"workflow-name",lineStart:1},metadata:{workflowPath:file.path}});
    builder.addEdge({from:fileId,to:workflow.id,type:"implements",source:{path:file.path,adapter:"yaml-actions",rule:"workflow-file"}});
    let currentJob=null,currentStep=null,inJobs=false,inSteps=false;
    for(let i=0;i<lines.length;i++){
      const line=lines[i],jobMatch=line.match(/^  ([A-Za-z0-9_-]+):\s*$/);
      if(/^jobs:\s*$/.test(line)){inJobs=true;inSteps=false;continue;}
      if(inJobs&&jobMatch&&jobMatch[1]!=="steps"){
        currentJob=builder.addNode({type:"job",key:file.path+"#"+jobMatch[1],name:jobMatch[1],path:file.path,state:"observed",source:{path:file.path,lineStart:i+1,lineEnd:i+1,sha256:file.sha256,adapter:"yaml-actions",rule:"job-key"}});
        builder.addEdge({from:workflow.id,to:currentJob.id,type:"contains",source:{path:file.path,lineStart:i+1,adapter:"yaml-actions"}});
        inSteps=false;currentStep=null;continue;
      }
      if(inJobs&&/^    steps:\s*$/.test(line)){inSteps=true;continue;}
      if(inSteps&&currentJob){
        const item=line.match(/^      -\s+(?:name:\s*(.+)|uses:\s*(.+)|run:\s*(.+))$/);
        if(item){
          const name=(item[1]||item[2]||item[3]||"step").replace(/^["']|["']$/g,"").slice(0,120);
          currentStep=builder.addNode({type:"step",key:file.path+"#"+currentJob.name+"#"+(i+1),name,path:file.path,state:"observed",source:{path:file.path,lineStart:i+1,lineEnd:i+1,sha256:file.sha256,adapter:"yaml-actions",rule:"step-entry"},metadata:{uses:item[2]||null,run:item[3]||null}});
          builder.addEdge({from:currentJob.id,to:currentStep.id,type:"contains",source:{path:file.path,lineStart:i+1,adapter:"yaml-actions"}});
          if(item[2]){
            const tool=builder.addNode({type:"tool",key:item[2],name:item[2],state:"declared",source:{path:file.path,lineStart:i+1,lineEnd:i+1,sha256:file.sha256,adapter:"yaml-actions",rule:"action-reference"},metadata:{kind:"github-action"}});
            builder.addEdge({from:currentStep.id,to:tool.id,type:"uses",state:"declared",source:{path:file.path,lineStart:i+1,adapter:"yaml-actions"}});
          }
          if(item[3]){
            const command=item[3],matches=[...command.matchAll(/(?:python3?|node)\s+((?:\.github|tools)\/[^\s"';&|]+)/g)];
            for(const match of matches){
              const scriptId=lookup.get("file:"+match[1]);
              if(scriptId)builder.addEdge({from:currentStep.id,to:scriptId,type:"executes",state:"declared",source:{path:file.path,lineStart:i+1,adapter:"yaml-actions"},metadata:{command:"fixed-path-reference"}});
            }
          }
        }
      }
    }
  }
};
