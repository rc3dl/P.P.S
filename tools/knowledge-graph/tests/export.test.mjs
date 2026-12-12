import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { createGraph, GraphBuilder } from "../core/builder.mjs";
import { validateGraph } from "../core/validator.mjs";
import { writeGraphPackage, toMermaid } from "../core/export.mjs";

test("export returns summary metadata and writes every package resource with SHA-256", async (t) => {
  const graph = createGraph({
    project: "export-fixture",
    repository: "fixture/export",
    sha: "a".repeat(40),
    runId: 41,
    runAttempt: 2,
  });
  const builder = new GraphBuilder(graph);
  const project = builder.addNode({ type: "project", key: "export-fixture", name: "Export fixture", source: { path: "." } });
  const file = builder.addNode({ type: "file", key: "src/index.js", name: "index.js", path: "src/index.js", source: { path: "src/index.js", lineStart: 1 } });
  builder.addEdge({ from: project.id, to: file.id, type: "contains", source: { path: "src/index.js" } });
  const validation = validateGraph(graph);
  assert.equal(validation.ok, true, validation.errors.join("; "));

  const out = await fs.mkdtemp(path.join(os.tmpdir(), "kge-export-"));
  t.after(() => fs.rm(out, { recursive: true, force: true }));
  const summary = await writeGraphPackage(graph, out, { validation });

  assert.equal(summary.project, "export-fixture");
  assert.equal(summary.repository, "fixture/export");
  assert.equal(summary.sha, "a".repeat(40));
  assert.equal(summary.runId, 41);
  assert.equal(summary.runAttempt, 2);
  assert.equal(typeof summary.digest, "string");
  assert.equal(summary.nodeCount, 2);

  const required = [
    "graph.json", "snapshot.json", "schema.json", "validation.json", "diff.json",
    "impact.json", "inventory.json", "capabilities.json", "coverage.json", "evolution.json",
    "provenance.json", "summary.json", "graph.mmd", "package-manifest.json",
  ];
  const names = new Set(await fs.readdir(out));
  for (const name of required) assert.ok(names.has(name), name + " missing");

  const manifest = JSON.parse(await fs.readFile(path.join(out, "package-manifest.json"), "utf8"));
  assert.equal(manifest.repository, "fixture/export");
  assert.equal(manifest.sha, "a".repeat(40));
  assert.equal(manifest.runId, 41);
  assert.equal(manifest.runAttempt, 2);
  assert.equal(manifest.graphDigest, summary.digest);
  assert.equal(manifest.files.length, 13);
  assert.equal((await fs.readdir(out)).length, 14);
  const evolution = JSON.parse(await fs.readFile(path.join(out, "evolution.json"), "utf8"));
  assert.deepEqual(evolution.proposals, []);
  assert.ok(manifest.files.every((entry) => Number.isInteger(entry.bytes) && /^[a-f0-9]{64}$/.test(entry.sha256)));
  assert.deepEqual(JSON.parse(await fs.readFile(path.join(out, "summary.json"), "utf8")), summary);
});

test("package manifests are deterministic for the same canonical graph", async (t) => {
  const graph = createGraph({
    project: "deterministic",
    repository: "fixture/deterministic",
    sha: "b".repeat(40),
    runId: 7,
    runAttempt: 1,
  });
  new GraphBuilder(graph).addNode({ type: "project", key: "deterministic", name: "Deterministic" });
  const roots = await Promise.all([0, 1].map(() => fs.mkdtemp(path.join(os.tmpdir(), "kge-export-deterministic-"))));
  t.after(() => Promise.all(roots.map((root) => fs.rm(root, { recursive: true, force: true }))));

  const summaries = await Promise.all(roots.map((root) => writeGraphPackage(graph, root)));
  assert.equal(summaries[0].digest, summaries[1].digest);
  const manifests = await Promise.all(roots.map(async (root) =>
    JSON.parse(await fs.readFile(path.join(root, "package-manifest.json"), "utf8"))
  ));
  assert.deepEqual(manifests[0].files, manifests[1].files);
});


test("Mermaid export uses collision-resistant IDs and encodes label control characters",()=>{
 const graph=createGraph({project:"mermaid"});
 const builder=new GraphBuilder(graph);
 const first=builder.addNode({type:"component",key:"src/one.js",name:"Card ]--> [unsafe"});
 const second=builder.addNode({type:"component",key:"src/two.js",name:"Quoted \"name\"\n#"});
 builder.addEdge({from:first.id,to:second.id,type:"depends_on"});
 const output=toMermaid(graph);
 const ids=output.split(String.fromCharCode(10)).filter(line=>line.startsWith("  n")&&line.includes('["')).map(line=>line.trim().slice(0,line.indexOf("[")));
 assert.equal(ids.length,2);
 assert.ok(ids.every(id=>/^n[a-f0-9]{16}$/.test(id)));
 assert.equal(new Set(ids).size,2);
 assert.ok(output.includes("#93;"));
 assert.ok(output.includes("#91;"));
 assert.ok(output.includes("#34;"));
 assert.ok(output.includes("#10;"));
 assert.ok(!output.includes("Card ]--> [unsafe"));
});

test("graph package export rejects pre-existing unmanifested files",async t=>{
 const out=await fs.mkdtemp(path.join(os.tmpdir(),"kge-export-extra-"));
 t.after(()=>fs.rm(out,{recursive:true,force:true}));
 await fs.writeFile(path.join(out,"unexpected.json"),"{}");
 const graph=createGraph({project:"extra"});
 new GraphBuilder(graph).addNode({type:"project",key:"extra",name:"Extra"});
 await assert.rejects(()=>writeGraphPackage(graph,out),/Unexpected files/);
});
