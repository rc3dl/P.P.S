import { discoverFiles } from "../discovery/walk.mjs";
import { jsonAdapter } from "./json.mjs";
import { markdownAdapter } from "./markdown.mjs";
import { javascriptAdapter } from "./javascript.mjs";
import { pythonAdapter } from "./python.mjs";
import { yamlAdapter } from "./yaml.mjs";
import { gitAdapter } from "./git.mjs";
import { evidenceAdapter } from "./evidence.mjs";

export const ppsAdapter={
  id:"pps",formats:["P.P.S repository"],reliability:"medium",
  capabilities:["P.P.S React app, official Skills, workflows, scripts and audit evidence mapping"],
  limitations:["Semantic mapping is conservative; app capabilities are inferred from statically observed routes/components and remain unverified unless evidence edges support them."],
  async discover(context) {
    const {root,builder,project}=context;
    const scan=await discoverFiles(root);
    const projectNode=builder.addNode({type:"project",key:project,name:"P.P.S",description:"Student voting and participation platform repository",state:"observed",source:{path:"",adapter:"pps",rule:"project-adapter"},metadata:{adapter:"pps"}});
    const repo=builder.addNode({type:"repository",key:context.repository||"rc3dl/P.P.S",name:context.repository||"rc3dl/P.P.S",state:"observed",source:{path:".git",adapter:"pps",rule:"repository-config"}});
    builder.addEdge({from:projectNode.id,to:repo.id,type:"contains",source:{path:".",adapter:"pps",rule:"project-repository"}});
    const lookup=new Map();
    const directories=new Set();
    for(const file of scan.files){
      const parts=file.path.split("/");
      for(let i=1;i<parts.length;i++)directories.add(parts.slice(0,i).join("/"));
    }
    for(const dir of [...directories].sort((a,b)=>a.split("/").length-b.split("/").length||a.localeCompare(b))){
      const node=builder.addNode({type:"directory",key:dir,name:partsName(dir),path:dir,state:"observed",source:{path:dir,adapter:"pps",rule:"filesystem-directory"}});
      lookup.set("directory:"+dir,node.id);
      const parent=dir.includes("/")?dir.slice(0,dir.lastIndexOf("/")):null;
      builder.addEdge({from:parent?(lookup.get("directory:"+parent)||repo.id):repo.id,to:node.id,type:"contains",source:{path:dir,adapter:"pps",rule:"filesystem-hierarchy"}});
    }
    for(const file of scan.files){
      const node=builder.addNode({type:"file",key:file.path,name:partsName(file.path),path:file.path,state:"observed",source:{path:file.path,sha256:file.sha256,adapter:"filesystem",rule:"safe-file-discovery"},metadata:{bytes:file.bytes,extension:file.ext}});
      lookup.set("file:"+file.path,node.id);
      const parent=file.path.includes("/")?file.path.slice(0,file.path.lastIndexOf("/")):null;
      builder.addEdge({from:parent?(lookup.get("directory:"+parent)||repo.id):repo.id,to:node.id,type:"contains",source:{path:file.path,sha256:file.sha256,adapter:"filesystem",rule:"file-parent"}});
      builder.addSource({path:file.path,sha256:file.sha256,adapter:"filesystem",bytes:file.bytes});
      if(file.path.startsWith("src/")) {
        const module=builder.addNode({type:"module",key:file.path,name:file.path,state:"observed",source:{path:file.path,sha256:file.sha256,adapter:"pps",rule:"src-module"},metadata:{language:file.ext}});
        builder.addEdge({from:node.id,to:module.id,type:"implements",source:{path:file.path,adapter:"pps",rule:"source-module"}});
      }
    }
    for(const file of scan.files){
      const common={...context,root,project,builder,lookup,file};
      if(file.ext===".json")jsonAdapter.discover(common);
      else if([".md",".markdown"].includes(file.ext))markdownAdapter.discover(common);
      else if([".js",".jsx",".mjs",".cjs",".ts",".tsx"].includes(file.ext))javascriptAdapter.discover(common);
      else if(file.ext===".py")pythonAdapter.discover(common);
      else if([".yaml",".yml"].includes(file.ext))yamlAdapter.discover(common);
    }
    for(const file of scan.files.filter(f=>
      (f.path.startsWith(".github/scripts/")&&[".py",".js",".mjs"].includes(f.ext)) ||
      f.path==="tools/knowledge-graph/cli.mjs"
    )){
      const fileId=lookup.get("file:"+file.path);
      const script=builder.addNode({type:"script",key:file.path,name:file.path.split("/").at(-1),path:file.path,state:"observed",source:{path:file.path,sha256:file.sha256,adapter:"pps",rule:"script-path-classification"}});
      if(fileId)builder.addEdge({from:fileId,to:script.id,type:"implements",state:"observed",source:{path:file.path,adapter:"pps",rule:"script-file-link"}});
      lookup.set("script:"+file.path,script.id);
    }
    for(const [id,adapter] of [["javascript",javascriptAdapter],["python",pythonAdapter],["yaml",yamlAdapter],["markdown",markdownAdapter],["json",jsonAdapter]]) {
      builder.graph.findings.push({code:"adapter-capability",severity:"info",message:adapter.id+" discovery: "+adapter.capabilities.join("; "),source:{path:"tools/knowledge-graph/adapters/"+id+".mjs"}});
    }
    await gitAdapter.discover({...context,root,builder,project});
    await evidenceAdapter.discover({...context,root,builder,project});
    const capabilityHints=[
      {key:"public-entry",name:"Public entry and navigation",route:"inicio",tests:/navigation/i},
      {key:"student-voting",name:"Student voting journeys",route:"votaciones",tests:/vot/i},
      {key:"published-results",name:"Published results",route:"resultados",tests:/result/i},
      {key:"administration-access",name:"Administrative access surface",route:"admin",tests:/admin/i}
    ];
    const capabilityNodes=new Map();
    for(const hint of capabilityHints){
      const route=builder.graph.nodes.find(n=>n.type==="route"&&n.metadata.routeKey===hint.route);
      const capability=builder.addNode({
        type:"capability",key:hint.key,name:hint.name,
        description:"Capability inferred from an observed application route. Explicit E2E suite links are source-level coverage only; execution results and live Supabase/RLS verification remain separate.",
        state:"inferred",
        source:{path:"src/App.jsx",adapter:"pps",rule:"route-to-capability-hint"},
        metadata:{routeKey:hint.route,testCoverageState:"source-observed-only",executionVerified:false,liveSupabaseVerified:false}
      });
      capabilityNodes.set(hint.key,capability);
      if(route)builder.addEdge({
        from:route.id,to:capability.id,type:"implements",state:"observed",
        source:{path:"src/App.jsx",adapter:"pps",rule:"explicit-route-capability-map"}
      });
      const suites=builder.graph.nodes.filter(n=>n.type==="test_suite"&&hint.tests.test(n.name));
      for(const suite of suites)builder.addEdge({
        from:suite.id,to:capability.id,type:"related_to",state:"inferred",
        source:{path:suite.path||"tests/e2e",adapter:"pps",rule:"test-suite-name-hint-not-proof-of-coverage"},
        metadata:{confidence:"low",basis:"suite-name-pattern",notAValidation:true}
      });
    }
    const capabilityTestMappings=[
      {capability:"public-entry",path:"tests/e2e/navigation-and-forms.spec.js",match:/landing hero and navigation remain aligned|landing navigation fits narrow screens/,fixtureMode:"browser-only"},
      {capability:"public-entry",path:"tests/e2e/accessibility-regressions.spec.js",match:/Skip link, brand anchors|Public section navigation keeps a 44px/,fixtureMode:"browser-only"},
      {capability:"student-voting",path:"tests/e2e/product-workflows.spec.js",match:/active Student can submit a vote|duplicate vote conflict/,fixtureMode:"mocked-supabase"},
      {capability:"published-results",path:"tests/e2e/results.spec.js",match:/^Resultados ·/,fixtureMode:"mocked-supabase"},
      {capability:"administration-access",path:"tests/e2e/admin-access.spec.js",match:/administrative role changes|co-owner can access invitations|owner dashboard loads|student session cannot enter/,fixtureMode:"mocked-supabase"},
      {capability:"administration-access",path:"tests/e2e/product-workflows.spec.js",match:/Admin cannot vote|Co-owner cannot vote/,fixtureMode:"mocked-supabase"}
    ];
    for(const mapping of capabilityTestMappings){
      const capability=capabilityNodes.get(mapping.capability);
      const suites=builder.graph.nodes.filter(n=>n.type==="test_suite"&&n.path===mapping.path&&mapping.match.test(n.name));
      if(!suites.length){
        builder.finding({
          code:"capability-test-map-unresolved",severity:"warning",
          message:"Explicit capability test mapping did not resolve: "+mapping.capability+" / "+mapping.path,
          source:{path:mapping.path,adapter:"pps",rule:"explicit-test-capability-source-map"},
          metadata:{capability:mapping.capability,pattern:String(mapping.match)}
        });
      }
      for(const suite of suites){
        const source={path:suite.path,adapter:"pps",rule:"explicit-test-capability-source-map"};
        if(suite.provenance?.source?.sha256)source.sha256=suite.provenance.source.sha256;
        builder.addEdge({
          from:suite.id,to:capability.id,type:"validates",state:"observed",
          source,
          metadata:{
            confidence:"explicit-source-map",
            validationScope:"test-source-only",
            executionEvidenceRequired:true,
            executionVerified:false,
            liveSupabaseVerified:false,
            fixtureMode:mapping.fixtureMode,
            testTitle:suite.name
          }
        });
      }
    }
    for(const skip of scan.skipped.slice(0,500))builder.finding({code:"source-excluded",severity:"info",message:"Source omitted by safety policy: "+skip.reason,source:{path:skip.path},metadata:{bytes:skip.bytes||null}});
    if(scan.skipped.length>500)builder.finding({code:"source-exclusion-truncated",severity:"warning",message:"More than 500 source exclusions; detailed list truncated.",metadata:{count:scan.skipped.length}});
    builder.graph.findings.push({code:"discovery-summary",severity:"info",message:"Safe static discovery completed.",source:{path:"."},metadata:{fileCount:scan.files.length,skippedCount:scan.skipped.length}});
  }
};
function partsName(value){return String(value).split("/").at(-1);}
