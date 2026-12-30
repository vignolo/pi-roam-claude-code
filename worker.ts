import { claudePlugin } from "./plugin.ts";
import { contribute, defineFacet, type Provider } from "@earendil-works/pi-roam/v1";
import { registerSessionResourceCleanup } from "@earendil-works/pi-roam/v1/worker";
import { thingHarness } from "@earendil-works/pi-roam/v1/worker/harness";
import { ModelProviderCode } from "@earendil-works/pi-roam/v1/worker/providers";
import { ClaudeModels } from "./contract.ts";
import { closeClaudeProcesses } from "./src/claude-cli.ts";
import { createClaudeCodeProvider } from "./src/provider.ts";
import { restoreRoute } from "./routes.ts";
import { streamClaudeCode } from "./src/stream.ts";

export async function load(): Promise<Provider> {
  return createClaudeCodeProvider((model, context, options) => {
    restoreRoute(model);
    return streamClaudeCode(model, context, options);
  });
}

export default defineFacet((host, self) => {
  thingHarness(self, ClaudeModels);
  self.contribute(ModelProviderCode, [{ kind: ClaudeModels.name, load }]);
  contribute(host, claudePlugin.id("cleanup"), (object) =>
    object.open(
      async () =>
        registerSessionResourceCleanup((id) => {
          void closeClaudeProcesses(id);
        }),
      async (unregister) => {
        unregister();
        await closeClaudeProcesses();
      },
    ),
  );
});
