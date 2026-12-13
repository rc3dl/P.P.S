import { canonicalId } from "../core/schema.mjs";

export const jsonAdapter={
  id:"json",formats:[".json"],reliability:"high",
  capabilities:["JSON file and object discovery","package dependency inventory","official Skills manifest inventory"],
  limitations:["Does not execute JSON references or infer runtime behaviour."],
  discover({file,builder,project,lookup}) {
    let data;
    try{data=JSON.parse(file.content);}catch{builder.finding({code:"json-invalid",severity:"warning",message:"Invalid JSON was not interpreted.",source:{path:file.path}});return;}
    const fileId=canonicalId(project,"file",file.path);
    if(file.path==="package.json"){
      for(const section of ["dependencies","devDependencies","optionalDependencies","peerDependencies"]){
        for(const [name,version] of Object.entries(data[section]||{})){
          const node=builder.addNode({type:"dependency",key:name,name,description:"Package dependency ("+section+")",path:null,state:"observed",source:{path:file.path,lineStart:null,lineEnd:null,sha256:file.sha256,adapter:"json",rule:"package-dependency"},metadata:{version:String(version),section}});
          builder.addEdge({from:fileId,to:node.id,type:"depends_on",state:"observed",source:{path:file.path,adapter:"json",rule:"package-dependency"}});
        }
      }
    }
    if(file.path===".github/skills/manifest.json" && Array.isArray(data.skills)){
      for(const item of data.skills){
        if(!item||typeof item.id!=="string")continue;
        const skill=builder.addNode({type:"skill",key:item.id,name:item.id,description:item.description||"Skill declared in the repository manifest",state:"declared",source:{path:file.path,sha256:file.sha256,adapter:"json",rule:"official-skill-manifest"},metadata:{repository:item.repo||item.repository||null,ref:item.ref||item.commit||null,sourcePath:item.path||item.source_path||null,declaredName:item.declared_name||null,mode:item.mode||"unspecified",installed:false}});
        builder.addEdge({from:fileId,to:skill.id,type:"declares",state:"declared",source:{path:file.path,adapter:"json",rule:"official-skill-manifest"}});
        const installer=lookup?.get("script:.github/scripts/install-skills.mjs")||lookup?.get("file:.github/scripts/install-skills.mjs");
        if(installer)builder.addEdge({from:installer,to:skill.id,type:"installs",state:"declared",source:{path:file.path,adapter:"json",rule:"skill-installer-manifest"}});
      }
    }
    if(file.path.endsWith("skills-verification.json") && Array.isArray(data.skills)){
      for(const item of data.skills){
        if(typeof item.id!=="string")continue;
        const skill=lookup?.get("skill:"+item.id);
        const audit=builder.addNode({type:"audit",key:"skills-integrity:"+item.id+":"+data.generated_at,name:"Skill integrity: "+item.id,state:"observed",source:{path:file.path,sha256:file.sha256,adapter:"json",rule:"skills-verification-report"},metadata:{status:item.status,installed:item.status==="installed-and-integrity-verified",verifiedFiles:item.integrity?.verified_file_count??null,expectedFiles:item.integrity?.expected_file_count??null,errors:item.integrity?.errors||[]}});
        if(skill)builder.addEdge({from:audit.id,to:skill,type:"validates",state:item.status==="installed-and-integrity-verified"?"verified":"observed",source:{path:file.path,adapter:"json",rule:"skills-verification-report"}});
      }
    }
  }
};
