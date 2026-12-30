import assert from "node:assert/strict";
import { test } from "node:test";
import { mkdtemp, writeFile, rm, cp, mkdir } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { BACKGROUND_CONTEXT as ctx, until } from "@earendil-works/pi-roam/v1";
import {
  testServer,
  thingsStore,
  person,
  owner,
  within,
  pluginFacet,
} from "@earendil-works/pi-roam/v1/testing";
import { ClaudeModels } from "../contract.ts";
import { discover } from "../discovery.ts";
import { definition, restoreRoute } from "../routes.ts";
import { nativeModel } from "../src/model-catalog.ts";

const root = join(import.meta.dirname, "..");
test("Roam server: local CLI account, discovery and access control", { timeout: 30000 }, async (t) => {
  const dir = await mkdtemp(join(tmpdir(), "roam-claude-fake-"));
  const executable = join(dir, "claude");
  let active: Awaited<ReturnType<typeof testServer>> | undefined;
  const old = process.env.PI_CLAUDE_CODE_COMMAND;
  process.env.PI_CLAUDE_CODE_COMMAND = executable;
  t.after(async () => {
    await active?.close(ctx);
    if (old === undefined) delete process.env.PI_CLAUDE_CODE_COMMAND;
    else process.env.PI_CLAUDE_CODE_COMMAND = old;
    await rm(dir, { recursive: true, force: true });
  });
  assert.equal((await discover()).status.state, "missing");
  await writeFile(
    executable,
    `#!/usr/bin/env node
import {createInterface} from 'node:readline';
if (process.argv.includes('auth')) {
 console.log(JSON.stringify({loggedIn:true,subscriptionType:process.env.TEST_SUBSCRIPTION})); process.exit(0);
}
const row = {value:'test[1m]', resolvedModel:'claude-test[1m]',displayName:'Test',description:'1M context'};
for await (const line of createInterface({input:process.stdin})) {
 const frame=JSON.parse(line);
 if (frame.type==='user' && frame.shouldQuery !== false) process.exit(1);
 if (frame.type==='control_request') console.log(JSON.stringify({type:'control_response',response:{request_id:frame.request_id,subtype:'success',response:{models:[row,row]}}}));
}`,
    { mode: 0o700 },
  );
  assert.equal((await discover()).status.state, "noPlan");
  process.env.TEST_SUBSCRIPTION = "max";
  t.after(() => {
    delete process.env.TEST_SUBSCRIPTION;
  });
  const catalog = await discover();
  assert.equal(catalog.models.size, 1);
  const model = JSON.parse(JSON.stringify(definition(catalog.models.get("claude-test")!)));
  restoreRoute(model);
  assert.equal(nativeModel(model.id), "test[1m]");
  // As in the desktop app, Roam itself lives outside this plugin's source tree.
  const staged = join(dir, "plugin");
  await mkdir(staged);
  for (const name of [
    "src",
    "package.json",
    "plugin.json",
    "README.md",
    "contract.ts",
    "plugin.ts",
    "claude-mark.tsx",
    "server.ts",
    "web.tsx",
    "messages.ts",
    "worker.ts",
    "discovery.ts",
    "routes.ts",
  ]) {
    await cp(join(root, name), join(staged, name), { recursive: true });
  }
  const dep = "node_modules/@earendil-works/pi-ai";
  await cp(join(root, dep), join(staged, dep), { recursive: true });
  await pluginFacet(staged, "worker", ctx);
  const server = await testServer({ plugins: [staged] }, ctx);
  active = server;
  const things = await thingsStore(server.host, ctx);
  const me = await owner(server, ctx);
  const make = (person: typeof me.person) =>
    things.make(
      {
        kind: ClaudeModels.name,
        workspace: things.pi,
        name: "Claude",
        input: {},
        by: { kind: "person", person },
      },
      ctx,
    );
  const other = await person(server, { name: "Other" }, ctx);
  await assert.rejects(make(other.person));
  const thing = await make(me.person);
  await server.host.root(
    async (c) => {
      const ref = await c.get(ClaudeModels.contract, { workspace: things.pi, thing });
      const list = await ref.models!.watch(c);
      try {
        await until(ref.cli!, (status) => status.state !== "checking", within("CLI catalog", c));
        assert.equal(ref.cli!.value.state, "ready");
        await until(ref.models!, (value) => value.rows.length === 1, within("models", c));
        assert.equal(ref.models!.value.rows[0].model, "claude-test");
        assert.equal(ref.promptCache!.value.warm, false);
        assert.equal(ref.authorize, undefined);
        delete process.env.TEST_SUBSCRIPTION;
        await ref.refreshModels!({}, c);
        await until(ref.cli!, (status) => status.state === "noPlan", within("lost subscription", c));
        await until(ref.models!, (value) => value.rows.length === 0, within("remove unavailable models", c));
      } finally {
        await list.stop();
      }
    },
    ctx,
    { principal: me },
  );
});
