import { AdapterRegistry } from "../core/registry.mjs";
import { jsonAdapter } from "./json.mjs";
import { markdownAdapter } from "./markdown.mjs";
import { javascriptAdapter } from "./javascript.mjs";
import { pythonAdapter } from "./python.mjs";
import { yamlAdapter } from "./yaml.mjs";
import { gitAdapter } from "./git.mjs";
import { evidenceAdapter } from "./evidence.mjs";
import { createGenericRepositoryAdapter } from "./generic.mjs";

export function createDefaultRegistry(){
  return new AdapterRegistry()
    .register(createGenericRepositoryAdapter())
    .register(jsonAdapter)
    .register(markdownAdapter)
    .register(javascriptAdapter)
    .register(pythonAdapter)
    .register(yamlAdapter)
    .register(gitAdapter)
    .register(evidenceAdapter);
}
export {jsonAdapter,markdownAdapter,javascriptAdapter,pythonAdapter,yamlAdapter,gitAdapter,evidenceAdapter};
