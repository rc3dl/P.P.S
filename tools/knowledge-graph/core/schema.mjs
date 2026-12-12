export const ENGINE_VERSION = "0.1.0";
export const SCHEMA_VERSION = 1;

export const NODE_TYPES = new Set([
  "project","repository","module","directory","file","component","function","route",
  "skill","document","reference","rule","requirement","decision","capability","policy",
  "workflow","job","step","script","tool","runtime","environment","dependency","process",
  "test","test_suite","validator","audit","finding","evidence","artifact","report",
  "manifest","approval","execution","release"
]);

export const RELATION_TYPES = new Set([
  "contains","depends_on","imports","calls","uses","installs","executes","precedes",
  "produces","consumes","validates","tests","declares","reviews","implements","documents","protects",
  "requires","supersedes","belongs_to","enables","related_to","evidenced_by"
]);

export const DIMENSIONS = new Set(["structural","functional","operational","evidence"]);
export const EPISTEMIC_STATES = new Set([
  "declared","observed","verified","inferred","proposed","stale","invalid"
]);

export const ACYCLIC_RELATIONS = new Set([
  "contains","depends_on","precedes","requires","supersedes","belongs_to"
]);

export function canonicalId(project, type, key) {
  const safe = String(key).replace(/\\/g, "/").replace(/^\/+|\/+$/g, "");
  return String(project) + ":" + String(type) + ":" + safe;
}

export function dimensionFor(type) {
  if (["project","repository","module","directory","file","component","function","route","dependency"].includes(type)) return "structural";
  if (["skill","document","reference","rule","requirement","decision","capability","policy"].includes(type)) return "functional";
  if (["workflow","job","step","script","tool","runtime","environment","process","test","test_suite","validator"].includes(type)) return "operational";
  return "evidence";
}
