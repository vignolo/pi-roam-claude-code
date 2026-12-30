import { EpochMs, admin, obj, oneOf, str, type Static } from "@earendil-works/pi-roam/v1";
import { ModelProvider } from "@earendil-works/pi-roam/v1/providers";
import { messages } from "./messages.ts";
import { claudePlugin } from "./plugin.ts";

export const CliStatus = obj({
  state: oneOf("checking", "ready", "missing", "loggedOut", "unknown", "noPlan"),
  detail: str(),
});
export type CliStatus = Static<typeof CliStatus>;

export const About = obj({
  plan: str(),
  checkedAt: EpochMs,
});
export type About = Static<typeof About>;

export const ClaudeModels = claudePlugin.thing("models", {
  implements: ModelProvider,
  version: 1,
  make: { atLeast: admin, for: "people" },
  state: {
    cli: CliStatus,
    about: About,
    command: str(),
  },
  ticks: {
    inspect: { label: messages.message("tickInspect"), gives: ["command"] },
  },
  input: obj({}),
});
