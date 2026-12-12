export const yamlAdapter={
  id:"yaml",formats:[".yaml",".yml"],reliability:"medium",
  capabilities:["Conservative GitHub Actions YAML job and step inventory"],
  limitations:["Subset parser only; no YAML anchors, custom tags, interpolation evaluation or command execution."],
  discover({file,builder,lookup}) {
    if(!file.path.startsWith(".github/workflows/"))return;
    const fileId=lookup.get("file:"+file.path),lines=file.content.split(/\r?\n/);
    const workflowName=(lines.find(x=>/^name:\s*/.test(x))||"").replace(/^name:\s*/,"").replace(/^["']|["']$/g,"")||file.path;
    const workflow=builder.addNode({type:"workflow",key:file.path,name:workflowName,path:file.path,state:"observed",source:{path:file.path,sha256:file.sha256,adapter:"yaml-actions",rule:"workflow-name",lineStart:1},metadata:{workflowPath:file.path}});
    builder.addEdge({from:fileId,to:workflow.id,type:"implements",source:{path:file.path,adapter:"yaml-actions",rule:"workflow-file"}});
    let inJobs=false,inSteps=false,currentJob=null,currentStep=null,stepIndex=0;
    for(let i=0;i<lines.length;i++){
      const line=lines[i];
      const jobMatch=line.match(/^  ([A-Za-z0-9_-]+):\s*$/);
      if(/^jobs:\s*$/.test(line)){inJobs=true;inSteps=false;currentJob=null;continue;}
      if(inJobs&&jobMatch){
        currentJob=builder.addNode({type:"job",key:file.path+"#"+jobMatch[1],name:jobMatch[1],path:file.path,state:"observed",source:{path:file.path,lineStart:i+1,lineEnd:i+1,sha256:file.sha256,adapter:"yaml-actions",rule:"job-key"}});
        builder.addEdge({from:workflow.id,to:currentJob.id,type:"contains",source:{path:file.path,lineStart:i+1,adapter:"yaml-actions"}});
        inSteps=false;currentStep=null;continue;
      }
      if(inJobs&&/^    steps:\s*$/.test(line)){inSteps=true;currentStep=null;stepIndex=0;continue;}
      if(!inSteps||!currentJob)continue;
      const stepStart=line.match(/^      -\s*(.*)$/);
      if(stepStart){
        stepIndex++;
        const text=stepStart[1]||"step";
        const nameMatch=text.match(/(?:^|\s)name:\s*(.+)$/);
        const usesMatch=text.match(/(?:^|\s)uses:\s*(.+)$/);
        const runMatch=text.match(/(?:^|\s)run:\s*(.+)$/);
        const name=(nameMatch?.[1]||usesMatch?.[1]||runMatch?.[1]||"step "+stepIndex).replace(/^["']|["']$/g,"").slice(0,120);
        currentStep=builder.addNode({type:"step",key:file.path+"#"+currentJob.name+"#"+stepIndex,name,path:file.path,state:"observed",source:{path:file.path,lineStart:i+1,lineEnd:i+1,sha256:file.sha256,adapter:"yaml-actions",rule:"step-entry"},metadata:{uses:usesMatch?.[1]?.trim()||null,runPresent:Boolean(runMatch),runKind:runMatch?"inline":null}});
        builder.addEdge({from:currentJob.id,to:currentStep.id,type:"contains",source:{path:file.path,lineStart:i+1,adapter:"yaml-actions"}});
      }else if(currentStep){
        const field=line.match(/^        (uses|run):\s*(.*)$/);
        if(field){
          let fieldValue=field[2].trim().replace(/^["']|["']$/g,"");
          const isBlockRun=field[1]==="run" && ["|",">","|-",">-","|+",">+"].includes(fieldValue);
          if(isBlockRun){
            const body=[];let j=i+1;
            while(j<lines.length){
              const next=lines[j],indentation=(next.match(/^\s*/)||[""])[0].length;
              if(next.trim() && indentation<10)break;
              body.push(next.trim()?next.replace(/^\s{10}/,""):"");
              j++;
            }
            i=j-1;fieldValue=body.join("\n");
          }
          if(field[1]==="uses")currentStep.metadata.uses=fieldValue;
          else { currentStep.metadata.runPresent=true; currentStep.metadata.runKind=isBlockRun?"literal-block":"inline"; }
          if(field[1]==="uses"){
            const tool=builder.addNode({type:"tool",key:fieldValue,name:fieldValue,state:"declared",source:{path:file.path,lineStart:i+1,lineEnd:i+1,sha256:file.sha256,adapter:"yaml-actions",rule:"action-reference"},metadata:{kind:"github-action"}});
            builder.addEdge({from:currentStep.id,to:tool.id,type:"uses",state:"declared",source:{path:file.path,lineStart:i+1,adapter:"yaml-actions"}});
          }else{
            const command=fieldValue,matches=[...command.matchAll(/(?:python3?|node)\s+((?:\.github|tools)\/[^\s"';&|]+)/g)];
            for(const match of matches){
              const scriptId=lookup.get("script:"+match[1])||lookup.get("file:"+match[1]);
              if(scriptId)builder.addEdge({from:currentStep.id,to:scriptId,type:"executes",state:"declared",source:{path:file.path,lineStart:i+1,lineEnd:i+1,adapter:"yaml-actions"},metadata:{command:"fixed-path-reference"}});
            }
          }
        }
      }
    }
  }
};
