import assert from "node:assert/strict";
import test from "node:test";
import { supportedNode } from "../scripts/check-runtime.mjs";

test("source runtime guard rejects unsupported version gaps before building", () => {
  for (const version of ["18.20.0", "20.19.0", "21.9.0", "22.23.9", "23.0.0", "24.23.9", "25.2.0", "26.15.0", "26.15.1-rc.1", "27.0.0"]) {
    assert.equal(supportedNode(version), false, version);
  }
  for (const version of ["22.24.0", "24.24.0", "v24.24.1", "26.15.1", "26.16.0"]) {
    assert.equal(supportedNode(version), true, version);
  }
});
