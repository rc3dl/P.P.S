import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import {execFileSync} from "node:child_process";
import {gitAdapter} from "../adapters/git.mjs";
import {createGraph,GraphBuilder} from "../core/builder.mjs";
import {validateGraph} from "../core/validator.mjs";
import {discoverFiles} from "../discovery/walk.mjs";
import {createGenericRepositoryAdapter} from "../adapters/generic.mjs";
import {evidenceAdapter} from "../adapters/evidence.mjs";
import {buildGraph} from "../core/engine.mjs";
import {dependentsOf} from "../core/impact.mjs";

async function fixture(){
 const root=await fs.mkdtemp(path.join(os.tmpdir(),"kge-fixture-"));
 const files={
  "package.json":JSON.stringify({name:"fixture-js",dependencies:{react:"^19.0.0"}}),
  "README.md":"# Fixture JS\n\nSee [entry](src/index.js).\n",
  "src/index.js":"import React from 'react';\nexport function App(){ return React.createElement('main'); }\nexport function helper(){ return 1; }\n",
  ".github/workflows/test.yml":"name: fixture\non: push\njobs:\n  test:\n    steps:\n      - name: Run tests\n        run: node tools/check.mjs\n      - name: Checkout\n        uses: actions/checkout@v4\n",
  "tools/check.mjs":"export function check(){ return true; }\n",
  "main.py":"import json\nclass Store:\n    def read(self):\n        return json.loads('{}')\n",
  ".github/skills/manifest.json":JSON.stringify({skills:[{id:"demo-skill",repo:"example/skills",ref:"deadbeef",source_path:"skills/demo"}]}),
  ".env":"SUPABASE_SERVICE_ROLE_KEY=do-not-index",
  "large.json":"x".repeat(1024*1024+50)
 };
 for(const [name,content] of Object.entries(files)){const full=path.join(root,name);await fs.mkdir(path.dirname(full),{recursive:true});await fs.writeFile(full,content);}
 await fs.mkdir(path.join(root,"bin"),{recursive:true});await fs.writeFile(path.join(root,"bin","payload.json"),Buffer.from([0,1,2]));
 try{await fs.symlink(path.join(root,"main.py"),path.join(root,"escape.py"));}catch{}
 return root;
}

test("safe walker excludes secrets, binary files, oversized inputs and symlinks",async t=>{
 const root=await fixture();t.after(()=>fs.rm(root,{recursive:true,force:true}));
 const result=await discoverFiles(root);
 const names=result.files.map(x=>x.path);
 assert.ok(names.includes("src/index.js"));
 assert.ok(!names.includes(".env"));
 assert.ok(!names.includes("large.json"));
 assert.ok(!names.includes("bin/payload.json"));
 assert.ok(result.skipped.some(x=>x.reason==="sensitive-path"));
 assert.ok(result.skipped.some(x=>x.reason==="max-file-size"));
 assert.ok(result.skipped.some(x=>x.reason==="binary-content"));
});

test("generic adapter discovers JSON, YAML, Markdown, JavaScript and Python without P.P.S assumptions",async t=>{
 const root=await fixture();t.after(()=>fs.rm(root,{recursive:true,force:true}));
 const graph=createGraph({project:"fixture-js"}),builder=new GraphBuilder(graph);
 await createGenericRepositoryAdapter({project:"fixture-js",repository:"local/fixture-js"}).discover({root,builder,graph,project:"fixture-js",repository:"local/fixture-js"});
 const result=validateGraph(graph);
 assert.equal(result.ok,true,result.errors.join("; "));
 assert.ok(graph.nodes.some(n=>n.type==="dependency"&&n.name==="react"));
 assert.ok(graph.nodes.some(n=>n.type==="skill"&&n.name==="demo-skill"));
 assert.ok(graph.nodes.some(n=>n.type==="workflow"&&n.name==="fixture"));
 assert.ok(graph.nodes.some(n=>n.type==="job"&&n.name==="test"));
 assert.ok(graph.nodes.some(n=>n.type==="step"&&n.name==="Run tests"));
 assert.ok(graph.nodes.some(n=>n.type==="function"&&n.name==="helper"));
 assert.ok(graph.nodes.some(n=>n.type==="function"&&n.name==="read"));
 assert.ok(graph.edges.some(e=>e.type==="imports"));
 assert.ok(graph.edges.some(e=>e.type==="executes"));
 assert.ok(graph.edges.some(e=>e.type==="uses"));
 const runStep=graph.nodes.find(n=>n.type==="step"&&n.name==="Run tests");
 assert.equal(runStep.metadata.runPresent,true);
 assert.equal(Object.hasOwn(runStep.metadata,"run"),false);
 assert.equal(JSON.stringify(graph).includes("node tools/check.mjs"),false);
});

test("generic core handles a repository with no Skills and no Actions",async t=>{
 const root=await fs.mkdtemp(path.join(os.tmpdir(),"kge-minimal-"));
 t.after(()=>fs.rm(root,{recursive:true,force:true}));
 await fs.writeFile(path.join(root,"main.py"),"def hello():\n    return 'hello'\n");
 const graph=createGraph({project:"minimal"}),builder=new GraphBuilder(graph);
 await createGenericRepositoryAdapter({project:"minimal"}).discover({root,builder,graph,project:"minimal"});
 assert.ok(graph.nodes.some(n=>n.type==="function"&&n.name==="hello"));
 assert.equal(graph.nodes.filter(n=>n.type==="skill").length,0);
 assert.equal(graph.nodes.filter(n=>n.type==="workflow").length,0);
 assert.equal(validateGraph(graph).ok,true);
});

test("evidence adapter indexes taste findings and screenshot digests without copying image bytes",async t=>{
 const root=await fs.mkdtemp(path.join(os.tmpdir(),"kge-evidence-"));
 t.after(()=>fs.rm(root,{recursive:true,force:true}));
 const dir=path.join(root,"artifacts","skills-audit","taste-consistency");
 await fs.mkdir(dir,{recursive:true});
 const report={counts:{FAIL:1,WARN:0},widths:[{width:390,findings:[{check:"focus-visible",sev:"FAIL",sel:".card",msg:"Focus ring not visible",fix:"Use an opaque ring",crop:"390-focus.jpg"}]}],narrow:null};
 await fs.writeFile(path.join(dir,"report.json"),JSON.stringify(report));
 await fs.writeFile(path.join(dir,"390-focus.jpg"),Buffer.from([0xff,0xd8,0xff,0xd9]));
 const graph=createGraph({project:"evidence"}),builder=new GraphBuilder(graph);
 await evidenceAdapter.discover({root,builder,project:"evidence"});
 assert.ok(graph.nodes.some(n=>n.type==="audit"&&n.name==="Visual consistency and accessibility probe"));
 const finding=graph.nodes.find(n=>n.type==="finding"&&n.metadata.check==="focus-visible");
 const screenshot=graph.nodes.find(n=>n.type==="evidence"&&n.name.includes("390-focus.jpg"));
 assert.ok(finding);
 assert.ok(screenshot);
 assert.ok(graph.edges.some(e=>e.from===finding.id&&e.to===screenshot.id&&e.type==="evidenced_by"));
 assert.equal(JSON.stringify(graph).includes("base64"),false);
});

test("git adapter records a real local history and associates the repository without undefined context",async t=>{
 const root=await fs.mkdtemp(path.join(os.tmpdir(),"kge-git-"));
 t.after(()=>fs.rm(root,{recursive:true,force:true}));
 const run=(args)=>execFileSync("git",["-C",root,...args],{stdio:"pipe"});
 run(["init","-q"]);
 run(["config","user.name","KGE Fixture"]);
 run(["config","user.email","kge-fixture@example.invalid"]);
 await fs.writeFile(path.join(root,"README.md"),"# fixture\n");
 run(["add","README.md"]);run(["commit","-qm","initial"]);
 await fs.writeFile(path.join(root,"README.md"),"# fixture updated\n");
 run(["add","README.md"]);run(["commit","-qm","second"]);
 const graph=createGraph({project:"fixture"}),builder=new GraphBuilder(graph);
 await gitAdapter.discover({root,builder,project:"fixture",repository:"fixture/git"});
 const repository=graph.nodes.find(n=>n.type==="repository"&&n.name==="fixture/git");
 assert.ok(repository);
 const commits=graph.nodes.filter(n=>n.type==="execution"&&n.metadata.kind==="git-commit");
 assert.equal(commits.length,2);
 const head=commits.find(n=>n.provenance?.state==="verified");
 assert.ok(head);
 assert.ok(graph.edges.some(e=>e.from===head.id&&e.to===repository.id&&e.type==="belongs_to"));
 assert.ok(graph.edges.some(e=>e.type==="precedes"&&e.from!==e.to));
 assert.equal(validateGraph(graph).ok,true);
 const headCommit=commits.find(node=>node.provenance?.state==="verified");
 assert.equal(headCommit.metadata.historyWindow,20);
 assert.equal(headCommit.metadata.historyComplete,true);
 assert.equal(headCommit.metadata.shallowCheckout,false);
});

// The same adapter must report the visible boundary rather than claiming full history.
test("git adapter records shallow checkout history as incomplete",async t=>{
 const root=await fs.mkdtemp(path.join(os.tmpdir(),"kge-git-shallow-"));
 t.after(()=>fs.rm(root,{recursive:true,force:true}));
 const run=(args)=>execFileSync("git",["-C",root,...args],{stdio:"pipe"});
 run(["init","-q"]);
 run(["config","user.name","KGE Fixture"]);
 run(["config","user.email","kge-fixture@example.invalid"]);
 await fs.writeFile(path.join(root,"README.md"),"# shallow fixture\n");
 run(["add","README.md"]);run(["commit","-qm","initial"]);
 const head=run(["rev-parse","HEAD"]).toString("utf8").trim();
 await fs.writeFile(path.join(root,".git","shallow"),head+"\n");
 assert.equal(run(["rev-parse","--is-shallow-repository"]).toString("utf8").trim(),"true");
 const graph=createGraph({project:"shallow"}),builder=new GraphBuilder(graph);
 await gitAdapter.discover({root,builder,project:"shallow",repository:"fixture/shallow"});
 const commit=graph.nodes.find(node=>node.type==="execution"&&node.metadata.kind==="git-commit");
 assert.ok(commit);
 assert.equal(commit.metadata.shallowCheckout,true);
 assert.equal(commit.metadata.historyComplete,false);
 assert.ok(graph.findings.some(finding=>finding.code==="git-history-window-limited"));
 assert.equal(validateGraph(graph).ok,true);
});

test("relative JavaScript imports link files so dependents are found in one direction",async t=>{
 const root=await fs.mkdtemp(path.join(os.tmpdir(),"kge-imports-"));
 t.after(()=>fs.rm(root,{recursive:true,force:true}));
 await fs.writeFile(path.join(root,"base.mjs"),'import fs from "node:fs";\nexport const a=1;\n');
 await fs.writeFile(path.join(root,"user.mjs"),'import fs from "node:fs";\nimport { a } from "./base.mjs";\n');
 await fs.writeFile(path.join(root,"other.mjs"),'import fs from "node:fs";\n');
 const {graph}=await buildGraph({project:"imports",sourceRoot:root,adapters:[createGenericRepositoryAdapter({project:"imports"})]});
 const base=graph.nodes.find(n=>n.type==="file"&&n.path==="base.mjs");
 assert.deepEqual(dependentsOf(graph,[base.id]).map(n=>n.path),["user.mjs"]);
});
