import { defineConfig,devices } from "@playwright/test";
import path from "node:path";
import { fileURLToPath } from "node:url";
const here=path.dirname(fileURLToPath(import.meta.url));
const root=path.resolve(here,"../../../");
const graphOutput=path.resolve(process.env.KGE_OUT||path.join(root,"tools/knowledge-graph/viewer/fixtures"));
const graphSnapshot=path.resolve(process.env.KGE_GRAPH||path.join(root,"tools/knowledge-graph/viewer/fixtures/demo.json"));
export default defineConfig({
  testDir:path.join(root,"tools/knowledge-graph/tests/e2e"),
  testMatch:"**/*.spec.mjs",
  fullyParallel:true,forbidOnly:Boolean(process.env.CI),retries:process.env.CI?1:0,workers:2,
  timeout:45_000,expect:{timeout:8000},
  reporter:[["list"],["html",{outputFolder:path.join(root,"test-results/kge-explorer-report"),open:"never"}]],
  outputDir:path.join(root,"test-results/kge-explorer"),
  use:{baseURL:"http://127.0.0.1:4174",trace:"retain-on-failure",screenshot:"only-on-failure",viewport:{width:1440,height:900}},
  projects:[{name:"chromium",use:{...devices["Desktop Chrome"],browserName:"chromium"}}],
  webServer:{command:"npx vite --config tools/knowledge-graph/viewer/vite.config.js --host 127.0.0.1 --port 4174 --strictPort",url:"http://127.0.0.1:4174",reuseExistingServer:!process.env.CI,timeout:30_000,env:{KGE_OUT:graphOutput,KGE_GRAPH:graphSnapshot}}
});
