// Provider registration adapted from Esteban's MIT-licensed Claude provider (LICENSE.esteban).
import {
  callerKeyOf,
  defineFacet,
  type JsonValue,
  invalid,
  method,
  NO_TIME,
  nul,
  obj,
  PluginError,
  str,
  unknown,
} from "@earendil-works/pi-roam/v1";
import {
  DEFAULT_PROMPT_CACHE,
  ModelId,
  type ModelProviderInfo,
  ModelsRefreshedAt,
  PromptCache,
  type ProviderTypeId,
} from "@earendil-works/pi-roam/v1/providers";
import { OwnerAccess, thingServer } from "@earendil-works/pi-roam/v1/server";
import {
  CheckSchedule,
  ModelDefinitions,
  ModelRows,
  modelDefinition,
  modelInfo,
  modelRows,
  setPromptCache,
} from "@earendil-works/pi-roam/v1/server/providers";
import { About, ClaudeModels, CliStatus } from "./contract.ts";
import { messages } from "./messages.ts";
import { claudePlugin } from "./plugin.ts";
import { discover, type Catalog } from "./discovery.ts";
import { definition } from "./routes.ts";

const Cache = claudePlugin.thingValue(ClaudeModels, "prompt-cache", {
  version: 1,
  schema: PromptCache,
  empty: { ...DEFAULT_PROMPT_CACHE, warm: false },
});
const Cli = claudePlugin.local("cli", {
  version: 1,
  params: {},
  members: {
    status: CliStatus,
    rows: ModelRows,
    refreshedAt: ModelsRefreshedAt,
    about: About,
    command: str(),
    definition: method(obj({ model: ModelId }), unknown()),
    check: method(obj({}), nul()),
  },
});

export default defineFacet((host, facet) => {
  host.serve(Cli, (_params, self) => {
    const found = self.writable<Catalog>({
      status: { state: "checking", detail: "" },
      models: new Map(),
      checkedAt: NO_TIME,
      command: "",
      plan: "",
    });
    const schedule = new CheckSchedule();
    let checking: Promise<void> | undefined;
    function check(signal?: AbortSignal) {
      return (checking ??= discover(signal)
        .then((result) => {
          found.set(result);
          schedule.dueIn(result.status.state === "ready" ? 4 * 3600_000 : 300_000);
        })
        .finally(() => {
          checking = undefined;
        }));
    }
    self.onLive((ctx) => {
      schedule.dueIn(0);
      return schedule.run(() => check(ctx.abortSignal), ctx);
    });
    return {
      status: self.derive([found], ([c]) => c.status),
      command: self.derive([found], ([c]) => c.command),
      about: self.derive([found], ([c]) => ({ plan: c.plan, checkedAt: c.checkedAt })),
      rows: modelRows(
        self,
        self.derive([found], ([c]) => Array.from(c.models.values(), (row) => modelInfo(definition(row)))),
      ),
      refreshedAt: self.derive(
        [found],
        ([c]): ModelsRefreshedAt =>
          c.status.state === "ready" ? { kind: "refreshed", at: c.checkedAt } : { kind: "never" },
      ),
      definition: async ({ model }) => {
        const row = found.value.models.get(model);
        return row ? modelDefinition(definition(row)) : null;
      },
      check: async () => {
        await check();
        return null;
      },
    };
  });
  thingServer(host, ClaudeModels, {
    policy: { restrict: {} },
    values: [Cache],
    making: async ({ by }, ctx) => {
      if (by.kind !== "person" || !(await ctx.get(OwnerAccess, { callerKey: callerKeyOf(by) })).owner.value)
        throw new PluginError("refused", "Owner required", { message: messages.message("ownerOnly") });
    },
    implement: ({ thing, self }) => {
      const cli = self.get(Cli, {});
      const cache = Cache.at(self, thing);
      return {
        cli: self.derive([cli.status], ([status]) => status),
        about: self.derive([cli.about], ([about]) => about),
        command: () => self.derive([cli.command], ([command]) => command),
        info: self.derive(
          [cli.status],
          ([{ state }]): ModelProviderInfo => ({
            providerType: "claude-code" as ProviderTypeId,
            providerName: "Claude Code CLI",
            method: "oauth",
            status: state === "ready" ? "signedIn" : "signInAgain",
            catalog: { kind: "listed" },
          }),
        ),
        models: self.list("models", cli.rows).value,
        modelsRefreshedAt: self.derive([cli.refreshedAt], ([at]) => at),
        authorize: async () => {
          const { state, detail } = cli.status.value;
          if (state !== "ready")
            throw new PluginError("refused", "Claude CLI not ready", {
              message: state === "unknown" ? messages.message("unknown", detail) : messages.message(state),
            });
          return { auth: { apiKey: "external-process" }, source: "Claude Code CLI" };
        },
        signInAgain: async () => {
          throw invalid("args", "Use the CLI login", { message: messages.message("noSignIn") });
        },
        refreshModels: (_args, ctx) => cli.check({}, ctx),
        promptCache: cache.value,
        setPromptCache: (change, ctx) => setPromptCache(cache, change, ctx),
      };
    },
  });
  facet.contribute(ModelDefinitions, [
    {
      kind: ClaudeModels.name,
      definition: async (_thing, model, ctx) =>
        ((await (await ctx.get(Cli, {})).definition({ model }, ctx)) as JsonValue) ?? undefined,
    },
  ]);
});
