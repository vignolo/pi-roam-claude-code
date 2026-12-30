import type { Api, Model } from "@earendil-works/pi-roam/v1";
import { modelFromDiscovery, type DiscoveredClaudeModel } from "./src/model-catalog.ts";

// Roam separates the catalog server from the worker process. Preserve the CLI
// route (including aliases and [1m]) and capability flags across that boundary.
export function definition(row: DiscoveredClaudeModel): Model<Api> {
  return { ...modelFromDiscovery(row), compat: { cli: row } } as unknown as Model<Api>;
}
export function restoreRoute(model: Model<Api>) {
  const row = (model.compat as { cli?: DiscoveredClaudeModel } | undefined)?.cli;
  if (!row || modelFromDiscovery(row).id !== model.id)
    throw new Error("Refresh the Claude Code CLI catalog before using this model.");
}
