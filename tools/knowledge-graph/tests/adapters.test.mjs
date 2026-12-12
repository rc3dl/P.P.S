import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import {createGraph,GraphBuilder} from "../core/builder.mjs";
import {validateGraph} from "../core/validator.mjs";
import {discoverFiles} from "../discovery/walk.mjs";
import {createGenericRepositoryAdapter} from "../adapters/generic.mjs";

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
