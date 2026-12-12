import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import {discoverFiles} from "../discovery/walk.mjs";

async function createRoot(t) {
  const root=await fs.mkdtemp(path.join(os.tmpdir(),"kge-walker-"));
  t.after(()=>fs.rm(root,{recursive:true,force:true}));
  return root;
}

test("walker applies a deterministic aggregate byte budget and reports truncation",async t=>{
  const root=await createRoot(t);
  await fs.writeFile(path.join(root,"a.json"),JSON.stringify({a:1}));
  await fs.writeFile(path.join(root,"b.json"),JSON.stringify({b:2}));
  const result=await discoverFiles(root,{maxTotalBytes:12});
  assert.equal(result.files.length,1);
  assert.equal(result.files[0].path,"a.json");
  assert.equal(result.truncated,true);
  assert.equal(result.haltReason,"max-total-bytes");
  assert.ok(result.totalBytes<=12);
});

test("walker stops after the maximum file count instead of scanning the rest",async t=>{
  const root=await createRoot(t);
  for(let index=0;index<8;index++) await fs.writeFile(path.join(root,"file-"+index+".json"),"{}");
  const result=await discoverFiles(root,{maxFiles:3});
  assert.deepEqual(result.files.map(file=>file.path),["file-0.json","file-1.json","file-2.json"]);
  assert.equal(result.truncated,true);
  assert.equal(result.haltReason,"max-file-count");
});

test("walker limits skipped-record memory and returns the omitted count",async t=>{
  const root=await createRoot(t);
  for(let index=0;index<5;index++) await fs.writeFile(path.join(root,"file-"+index+".bin"),Buffer.from([0,1,2]));
  const result=await discoverFiles(root,{maxSkippedRecords:2});
  assert.equal(result.skipped.length,2);
  assert.equal(result.droppedSkippedRecords,3);
  assert.equal(result.truncated,false);
});

test("artifact discovery is confined to the exact skills-audit directory",async t=>{
  const root=await createRoot(t);
  await fs.mkdir(path.join(root,"artifacts","skills-audit"),{recursive:true});
  await fs.mkdir(path.join(root,"artifacts","skills-audit-extra"),{recursive:true});
  await fs.mkdir(path.join(root,"artifacts","other"),{recursive:true});
  await fs.writeFile(path.join(root,"artifacts","skills-audit","report.json"),"{}");
  await fs.writeFile(path.join(root,"artifacts","skills-audit-extra","extra.json"),"{}");
  await fs.writeFile(path.join(root,"artifacts","other","other.json"),"{}");
  const result=await discoverFiles(root);
  assert.ok(result.files.some(file=>file.path==="artifacts/skills-audit/report.json"));
  assert.ok(!result.files.some(file=>file.path.includes("skills-audit-extra")));
  assert.ok(!result.files.some(file=>file.path==="artifacts/other/other.json"));
  assert.ok(result.skipped.some(item=>item.path==="artifacts/skills-audit-extra"&&item.reason==="excluded-artifact-directory"));
});

test("walker enforces max depth and rejects invalid limits",async t=>{
  const root=await createRoot(t);
  const nested=path.join(root,"one","two","three");
  await fs.mkdir(nested,{recursive:true});
  await fs.writeFile(path.join(nested,"deep.json"),"{}");
  const result=await discoverFiles(root,{maxDepth:1});
  assert.equal(result.files.length,0);
  assert.ok(result.skipped.some(item=>item.reason==="max-depth"));
  await assert.rejects(()=>discoverFiles(root,{maxFiles:0}),/positive safe integer/);
});

test("walker ignores symlink files and never indexes their external target",async t=>{
  const root=await createRoot(t),outside=await createRoot(t);
  await fs.writeFile(path.join(outside,"secret.json"),"{\"not\":\"inside\"}");
  try { await fs.symlink(path.join(outside,"secret.json"),path.join(root,"linked.json")); }
  catch { t.skip("symlink creation is not available on this platform"); }
  const result=await discoverFiles(root);
  assert.equal(result.files.length,0);
  assert.ok(result.skipped.some(item=>item.path==="linked.json"&&item.reason==="symlink-not-followed"));
});
