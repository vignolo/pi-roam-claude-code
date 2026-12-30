# Claude Code CLI

Use your local [Claude Code](https://code.claude.com/) installation as a model provider in [Pi Roam](https://pi.dev/roam). **Roam runs the agent. Claude Code talks to the model.**

## Why this plugin?

I wanted to use Claude in Roam without asking a third-party app to sign in to my Claude account or manage my subscription tokens. [Anthropic’s credential rules](https://code.claude.com/docs/en/legal-and-compliance#authentication-and-credential-use) distinguish signing in to Claude Code yourself from a third-party app offering Claude.ai login or routing requests through a subscriber’s account for other users.

This port of [Earendil’s terminal extension](https://github.com/earendil-works/pi-claude-code) leaves sign-in and token refresh to the official CLI. It runs `claude -p` with Roam’s system prompt and structured conversation history. Roam still handles tool execution, approvals and compaction.

The plugin’s [local relay](ARCHITECTURE.md#local-turn-relay) processes authenticated requests in memory, including authorization headers. Using the CLI does **not** make this plugin an Anthropic-approved integration or exempt it from Anthropic’s policies. Use your own login, not a shared subscription.

> [!WARNING]
> **Experimental · Usage credits may apply.** The CLI login and model list do not guarantee subscription billing. The plugin stops when the CLI reports overage, but that report can arrive **after** a charge or not at all. Check [Claude usage settings](https://claude.ai/settings/usage) before testing and disable extra usage if you don’t want to spend credits. Roam’s cost estimate is not a bill.

## How the providers differ

| | Roam’s built-in Anthropic OAuth | [EstebanForge’s Claude ACP provider](https://www.npmjs.com/package/@estebanforge/pi-roam-claude-provider) | This plugin |
| --- | --- | --- | --- |
| Sign-in | Roam manages OAuth | Adapter uses the Claude Code login | Local Claude Code CLI manages login |
| Model requests | Roam calls Anthropic directly | ACP adapter → Claude Agent SDK | `claude -p` → local relay → Anthropic |
| Prompt and history | Roam sends structured messages | Adapter maintains a session; on reconstruction, Roam’s prompt and history become one text message | Roam supplies the CLI system prompt and replays structured messages |
| Tool calls | Roam executes API tool calls | SDK requests tools through an MCP bridge; Roam executes them | CLI sees an inert MCP tool list; only Roam executes calls |

This comparison covers Pi Roam 1.12.0, EstebanForge’s provider 0.1.6 with ACP core 0.1.3, and this plugin 0.1.0. It describes how requests are handled, not how Anthropic bills them.

## Install from GitHub

Tested against **Pi Roam 1.12.0**. Install Claude Code on the machine running Roam. Verify that `claude auth status` reports a subscription login. If needed, run `claude auth login` in a terminal. Do not copy tokens into Roam.

In **Plugins → Add plugin**, enter this source:

```text
git:github.com/vignolo/pi-roam-claude-code@v0.1.0
```

Or, if you have the Roam CLI:

```sh
pi-roam plugin install git:github.com/vignolo/pi-roam-claude-code@v0.1.0
```

### Connect a workspace

1. As the Pi owner, open the target workspace’s **Settings → New here** and select **Claude Code CLI** (not **Anthropic**).
2. Wait for **Ready**, then choose a model under **Claude Code CLI** in a new session. This does not change your default model.
3. Try a short message and a read-only tool request. Check Claude’s usage page afterwards.

The plugin installs on the Pi. The provider applies where you create it and below. **Anyone with permission to use this provider can consume the host’s account.** Keep it in a private workspace that only you can access. Workspaces are not separate billing accounts or filesystem sandboxes.

To remove it, switch sessions to a different provider, archive the Claude Code CLI provider, then remove the plugin source.

## Configuration

The server and worker need access to the same executable and login. Configure these optional environment variables on the Roam host, not in chat:

| Variable | Purpose |
| --- | --- |
| `PI_CLAUDE_CODE_COMMAND` | Path to the Claude executable if `claude` isn’t on `PATH`. On macOS and Linux the default lookup also checks `~/.local/bin/claude`. |
| `PI_CLAUDE_CODE_CONFIG_DIR` | Override the CLI configuration directory. |
| `PI_CLAUDE_CODE_ALLOW_USAGE_CREDITS` | Set to `1` only if you intend to allow reported overage. Off by default. |

If models are missing, check the CLI login and select **Refresh** in the provider settings. Discovery uses a non-generating initialization probe (`shouldQuery: false`) and may contact Claude’s catalog and telemetry services. It does not send your conversation. The provider checks periodically while in use.

## How it works

- Roam passes structured history to the CLI. An inert MCP inventory exposes tools; only Roam executes them. CLI-native tools, automatic memory and `CLAUDE.md` loading are disabled for model requests. Use Roam instructions for project rules.
- A loopback-only HTTP relay handles authenticated requests in memory, captures streaming responses and adjusts prompt-cache boundaries. Install only on a trusted host. Private temporary files contain the system prompt, tool inventory and settings; an abrupt termination can leave files behind.
- The CLI runs on the Roam host. Its working directory can differ from the project directory. Roam tools handle project files.
- Background cache warming defaults to off. Cache hits, TTL and preservation of signed thinking across live sessions depend on the CLI and model. Roam’s long retention selection does not force a one-hour cache.

See [Architecture](ARCHITECTURE.md) for the request path, replay and process reuse. Report bugs on [GitHub](https://github.com/vignolo/pi-roam-claude-code/issues). Redact prompts, access tokens, account details and private paths from reports.

## Development

Use the Node version in `.node-version` (26.15.1). From a fresh checkout:

```sh
git clone https://github.com/vignolo/pi-roam-claude-code.git
cd pi-roam-claude-code
npm ci --ignore-scripts
npm run check
npm test
```

The checks run TypeScript and Roam’s plugin validator. Tests use a fake CLI, local HTTP fixtures and a temporary Roam server. No Claude credentials or paid requests are needed. The Roam integration fixture targets macOS/Linux. Windows-specific launcher tests skip on other platforms.

For local development, add the checkout’s absolute path as a plugin source instead of the GitHub source. Review pending changes before applying edits. The package is marked `private` to prevent accidental npm publication; Git installation does not require npm publication.

## License and credits

MIT. The transport and tests are adapted from [Earendil’s pi-claude-code at 53f46bb](https://github.com/earendil-works/pi-claude-code/tree/53f46bb5f05ac97c01f077b5bc7b6bb765ce415f) ([license](LICENSE)). Roam registration and settings are adapted from [EstebanForge’s Claude provider](https://github.com/EstebanForge/pi-roam-plugins) 0.1.6 ([license](LICENSE.esteban)). This is an independent port, not an official Anthropic or Earendil release.
