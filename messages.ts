import { formatTime } from "@earendil-works/pi-roam/v1";
import { claudePlugin } from "./plugin.ts";

const MOMENT: Intl.DateTimeFormatOptions = { dateStyle: "medium", timeStyle: "short" };

export const messages = claudePlugin.messages({
  en: {
    kindTitle: "Claude Code CLI",
    ownerOnly: "Only the Pi owner can connect the host's Claude Code account.",
    noPlan: "A Claude subscription login is required. Run claude auth login on the host.",
    billing:
      "Uses this device’s Claude login for sessions with access. Usage credits may be charged before the CLI reports overage. Disable extra usage in Claude to avoid unexpected charges.",
    tickInspect: "See the Claude Code CLI",
    checking: "Checking the Claude Code CLI",
    ready: "Ready (Claude Code CLI)",
    missing: "The Claude Code CLI was not found",
    loggedOut: "Run `claude auth login` in a terminal to sign in",
    unknown: (detail: string) => (detail ? `Could not check Claude: ${detail}` : "Could not check Claude"),
    noSignIn: "Sign in by running `claude auth login` in a terminal on the Pi's machine.",
    noModels: "Claude: the CLI did not list its models.",
    details: "Details",
    checked: "Last checked",
    checkedAt: (at: number) => formatTime(at, MOMENT),
    plan: "Plan",
    command: "Executable",
  },
});
