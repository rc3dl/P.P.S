export function compareFileManifests(expected, actual) {
  const errors = [];
  const expectedMap = new Map();
  const actualMap = new Map();
  const safePath = value =>
    typeof value === "string" &&
    value.length > 0 &&
    !value.includes("\\") &&
    !value.includes("\x00") &&
    !value.startsWith("/") &&
    !/^[A-Za-z]:/.test(value) &&
    !value.split("/").some(part => part === "" || part === "." || part === "..");
  const collect = (entries, map, label) => {
    if (!Array.isArray(entries)) {
      errors.push(label + " manifest is not an array");
      return;
    }
    for (const entry of entries) {
      if (!entry || !safePath(entry.path) || !Number.isSafeInteger(entry.bytes) || entry.bytes < 0 || typeof entry.sha256 !== "string" || !/^[a-f0-9]{64}$/.test(entry.sha256) || entry.type === "symlink") {
        errors.push(label + " manifest contains an invalid file record");
        continue;
      }
      if (map.has(entry.path)) {
        errors.push(label + " manifest contains duplicate path: " + entry.path);
        continue;
      }
      map.set(entry.path, entry);
    }
  };
  collect(expected, expectedMap, "expected");
  collect(actual, actualMap, "actual");
  const missing = [...expectedMap.keys()].filter(key => !actualMap.has(key)).sort();
  const extra = [...actualMap.keys()].filter(key => !expectedMap.has(key)).sort();
  const changed = [];
  for (const [key, expectedEntry] of expectedMap) {
    const actualEntry = actualMap.get(key);
    if (actualEntry && (actualEntry.bytes !== expectedEntry.bytes || actualEntry.sha256 !== expectedEntry.sha256)) changed.push(key);
  }
  if (missing.length) errors.push("missing files: " + missing.join(", "));
  if (extra.length) errors.push("unlisted files: " + extra.join(", "));
  if (changed.length) errors.push("changed file hashes or sizes: " + changed.join(", "));
  return { ok: errors.length === 0, errors, missing, extra, changed, expected_count: expectedMap.size, actual_count: actualMap.size };
}
