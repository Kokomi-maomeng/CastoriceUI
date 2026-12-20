import assert from "node:assert/strict";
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
