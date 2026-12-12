import test from "node:test";
import assert from "node:assert/strict";
import { compareFileManifests } from "./skill-integrity.mjs";

const baseline = [
  { path: "SKILL.md", bytes: 10, sha256: "a".repeat(64) },
  { path: "references/guide.md", bytes: 20, sha256: "b".repeat(64) }
];

test("accepts an exact pinned file manifest", () => {
  const result = compareFileManifests(baseline, structuredClone(baseline));
  assert.equal(result.ok, true);
  assert.equal(result.expected_count, 2);
  assert.equal(result.actual_count, 2);
});

test("rejects modified file hashes and sizes", () => {
  const changed = structuredClone(baseline);
  changed[0].sha256 = "c".repeat(64);
  changed[1].bytes = 21;
  const result = compareFileManifests(baseline, changed);
  assert.equal(result.ok, false);
  assert.deepEqual(result.changed, ["SKILL.md", "references/guide.md"]);
});

test("rejects missing and additional files", () => {
  const actual = [baseline[0], { path: "extra.md", bytes: 1, sha256: "d".repeat(64) }];
  const result = compareFileManifests(baseline, actual);
  assert.deepEqual(result.missing, ["references/guide.md"]);
  assert.deepEqual(result.extra, ["extra.md"]);
});

test("rejects unsafe paths, duplicate paths and symlinks", () => {
  const actual = [
    { path: "../escape", bytes: 1, sha256: "a".repeat(64) },
    { path: "C:/escape", bytes: 1, sha256: "a".repeat(64) },
    { path: "dup.md", bytes: 1, sha256: "a".repeat(64) },
    { path: "dup.md", bytes: 1, sha256: "a".repeat(64) },
    { path: "link", bytes: 0, sha256: "a".repeat(64), type: "symlink" }
  ];
  const result = compareFileManifests([], actual);
  assert.equal(result.ok, false);
  assert.equal(result.errors.length, 5);
});

test("rejects malformed manifest records", () => {
  const result = compareFileManifests([{ path: "bad.md", bytes: -1, sha256: "nope" }], []);
  assert.equal(result.ok, false);
  assert.match(result.errors[0], /invalid file record/);
});


import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { assertSafeSkillDestination, isSafeRelativePath, isValidRepository, repositoryCacheKey, safeJoin, validateSkillSpec } from "./skill-installer-safety.mjs";

test("installer only accepts the dedicated child of runner temp and never the workspace", (t) => {
  const root=fs.mkdtempSync(path.join(os.tmpdir(),"pps-installer-safe-"));
  const runnerTemp=path.join(root,"runner-temp");
  const workspace=path.join(root,"workspace");
  fs.mkdirSync(runnerTemp);fs.mkdirSync(workspace);
  t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
  const accepted=path.join(runnerTemp,"pps-skills");
  assert.equal(assertSafeSkillDestination(accepted,{workspace,tempRoot:runnerTemp}),accepted);
  for(const rejected of [workspace,root,runnerTemp,os.tmpdir(),path.join(root,"other","pps-skills")]) {
    assert.throws(()=>assertSafeSkillDestination(rejected,{workspace,tempRoot:runnerTemp}));
  }
});

test("installer rejects symlink destinations and unsafe relative paths", (t) => {
  const root=fs.mkdtempSync(path.join(os.tmpdir(),"pps-installer-link-"));
  const runnerTemp=path.join(root,"runner-temp"),workspace=path.join(root,"workspace"),outside=path.join(root,"outside");
  fs.mkdirSync(runnerTemp);fs.mkdirSync(workspace);fs.mkdirSync(outside);
  const link=path.join(runnerTemp,"pps-skills");
  try { fs.symlinkSync(outside,link,"dir"); } catch { t.skip("symlink creation is unavailable"); }
  t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
  assert.throws(()=>assertSafeSkillDestination(link,{workspace,tempRoot:runnerTemp}),/dedicated runner-temp/);
  for(const unsafe of ["../escape","/absolute","C:/escape","a"+String.fromCharCode(92)+"b","a//b","./x",""]) {
    assert.equal(isSafeRelativePath(unsafe),false,unsafe);
  }
  assert.throws(()=>safeJoin("root","../escape"),/Unsafe path/);
  assert.equal(safeJoin("root","skills/one/SKILL.md"),path.resolve("root/skills/one/SKILL.md"));
});

test("upstream repository cache keys include exact pinned commits", () => {
  const first=repositoryCacheKey("example/skills","a".repeat(40));
  const second=repositoryCacheKey("example/skills","b".repeat(40));
  assert.notEqual(first,second);
  assert.equal(repositoryCacheKey("example/skills","a".repeat(40)),first);
});

test("installer rejects malformed pinned Skill specifications", () => {
  const valid={id:"demo-skill",repo:"example/skills",ref:"a".repeat(40),source_path:"skills/demo",declared_name:"demo-skill",required_paths:["SKILL.md","references/guide.md"]};
  assert.equal(validateSkillSpec(valid),true);
  assert.equal(isValidRepository("example/skills"),true);
  assert.equal(isValidRepository("https://example.com"),false);
  assert.equal(isValidRepository("example/skills/extra"),false);
  assert.throws(()=>validateSkillSpec({...valid,ref:"main"}),/Unpinned/);
  assert.throws(()=>validateSkillSpec({...valid,source_path:"../../outside"}),/Unsafe source/);
  assert.throws(()=>validateSkillSpec({...valid,repo:"https://example.com"}),/repository/);
  assert.throws(()=>validateSkillSpec({...valid,required_paths:["SKILL.md","../escape"]}),/required_paths/);
});
