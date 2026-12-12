import { AdapterRegistry } from "../core/registry.mjs";
import { ppsAdapter } from "./pps.mjs";
import { jsonAdapter } from "./json.mjs";
import { markdownAdapter } from "./markdown.mjs";
import { javascriptAdapter } from "./javascript.mjs";
import { pythonAdapter } from "./python.mjs";
import { yamlAdapter } from "./yaml.mjs";
import { gitAdapter } from "./git.mjs";
import { evidenceAdapter } from "./evidence.mjs";

export function createDefaultRegistry(){
  return new AdapterRegistry().register(jsonAdapter).register(markdownAdapter).register(javascriptAdapter).register(pythonAdapter).register(yamlAdapter).register(gitAdapter).register(evidenceAdapter).register(ppsAdapter);
}
export {ppsAdapter,jsonAdapter,markdownAdapter,javascriptAdapter,pythonAdapter,yamlAdapter,gitAdapter,evidenceAdapter};
