import assert from "node:assert/strict";
import path from "node:path";
import test from "node:test";
import { resolveConfig } from "vite";

test("Vite development and preview reject network host overrides before binding", async () => {
  const config = await resolveConfig({}, "serve");
  assert.equal(config.server.host, "127.0.0.1");
  assert.equal(config.preview.host, "127.0.0.1");
  for (const override of [{ server: { host: true } }, { server: { host: "0.0.0.0" } }, { preview: { host: "::" } }]) {
    await assert.rejects(resolveConfig(override, "serve"), /require a loopback host/);
  }
});

test("isolated Vite caches must stay inside the project dependency directory", async () => {
  const key = "CASTORICEUI_QA_CACHE_NAME";
  const saved = process.env[key];
  try {
    process.env[key] = ".vite-qa-../outside";
    await assert.rejects(resolveConfig({ logLevel: "silent" }, "serve"), /Invalid QA cache/);
    process.env[key] = ".vite-qa-test";
    const config = await resolveConfig({}, "serve");
    assert.equal(path.resolve(config.cacheDir), path.resolve("node_modules/.vite-qa-test"));
  } finally {
    if (saved === undefined) delete process.env[key];
    else process.env[key] = saved;
  }
});
