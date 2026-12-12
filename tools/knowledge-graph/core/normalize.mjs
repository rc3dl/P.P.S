import { createHash } from "node:crypto";

function stable(value) {
  if (Array.isArray(value)) return value.map(stable);
  if (value && typeof value === "object") {
    const result = {};
    for (const key of Object.keys(value).sort()) {
      if (["generatedAt","generated_at","timestamp","volatileTimestamp"].includes(key)) continue;
      result[key] = stable(value[key]);
    }
    return result;
  }
  return value;
}
export function canonicalize(value) { return JSON.stringify(stable(value)); }
export function sha256(value) {
  const bytes = Buffer.isBuffer(value) ? value : Buffer.from(typeof value === "string" ? value : canonicalize(value));
  return createHash("sha256").update(bytes).digest("hex");
}
export function normalizeGraph(graph) {
  const result = structuredClone(graph);
  result.nodes.sort((a,b)=>a.id.localeCompare(b.id));
  result.edges.sort((a,b)=>a.id.localeCompare(b.id));
  if (result.sources) result.sources.sort((a,b)=>String(a.path).localeCompare(String(b.path)));
  return result;
}
export function graphDigest(graph) {
  const normalized = normalizeGraph(graph);
  delete normalized.digest;
  return sha256(normalized);
}
