import { createGraph,GraphBuilder } from "./builder.mjs";
import { validateGraph } from "./validator.mjs";
import { normalizeGraph,graphDigest } from "./normalize.mjs";
import { dependencies,shortestPath,nodesWithoutValidation,capabilitiesWithoutImplementation } from "./query.mjs";
import { analyzeImpact } from "./impact.mjs";
import { diffGraphs } from "./diff.mjs";

export async function buildGraph({project,repository,sha,runId,runAttempt,sourceRoot=".",adapters=[]}={}) {
  const graph=createGraph({project,repository,sha,runId,runAttempt,sourceRoot}),builder=new GraphBuilder(graph);
  for(const adapter of adapters) await adapter.discover({root:sourceRoot,graph,builder,project,repository,sha,runId,runAttempt});
  const normalized=normalizeGraph(graph),validation=validateGraph(normalized);
  normalized.digest=graphDigest(normalized);
  return {graph:normalized,validation};
}
export const query={dependencies,shortestPath,nodesWithoutValidation,capabilitiesWithoutImplementation};
export { analyzeImpact,diffGraphs };
