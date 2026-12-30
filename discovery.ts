import { epochNow, type EpochMs } from "@earendil-works/pi-roam/v1";
import type { CliStatus } from "./contract.ts";
import { discoverClaudeModels, getClaudeStatus } from "./src/claude-cli.ts";
import { type DiscoveredClaudeModel, modelFromDiscovery } from "./src/model-catalog.ts";

export type Catalog = {
  status: CliStatus;
  checkedAt: EpochMs;
  command: string;
  plan: string;
  models: Map<string, DiscoveredClaudeModel>;
};

export async function discover(signal?: AbortSignal): Promise<Catalog> {
  const result: Catalog = {
    checkedAt: epochNow(),
    command: "",
    plan: "",
    models: new Map(),
    status: { state: "unknown", detail: "Check the CLI installation and environment on this device." },
  };
  try {
    const status = await getClaudeStatus(process.env, signal);
    result.command = status.command ?? "";
    if (!status.available) result.status.state = "missing";
    else if (status.diagnostic) return result;
    else if (!status.loggedIn) result.status.state = "loggedOut";
    else if (!status.subscription) result.status.state = "noPlan";
    else {
      result.plan = status.plan ?? "";
      const rows = await discoverClaudeModels(process.env, signal);
      for (const row of rows) result.models.set(modelFromDiscovery(row).id, row);
      result.status = { state: "ready", detail: "" };
    }
  } catch {
    // Raw CLI diagnostics can contain account details. Do not send them to viewers.
    signal?.throwIfAborted();
    result.models.clear();
  }
  return result;
}
