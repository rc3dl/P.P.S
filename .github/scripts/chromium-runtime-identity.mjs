export function parseInstalledChromiumVersion(output) {
  if (typeof output !== "string" || !output.trim()) {
    throw new TypeError("Chromium version output must be a non-empty string.");
  }
  const normalized = output.trim();
  const match = normalized.match(/^(?:Chromium|Google Chrome(?: for Testing)?|Chrome for Testing)\s+([0-9]+(?:\.[0-9]+){2,3})(?:\s+.*)?$/i);
  if (!match) {
    throw new Error("Could not parse an installed Chromium version from: " + normalized);
  }
  return match[1];
}
