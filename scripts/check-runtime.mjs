import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

// Run before npm ci, without relying on installed dependencies.
const engines = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8")).engines.node;
const minimums = engines.split(" || ").map((range) => {
  if (!/^\^\d+\.\d+\.\d+$/.test(range)) throw new Error("Expected a patched Node release per supported major");
  return range.slice(1).split(".").map(Number);
});

export function supportedNode(version) {
  if (!/^v?\d+\.\d+\.\d+$/.test(version)) return false;
  const [major, minor, patch] = version.replace(/^v/, "").split(".").map(Number);
  return minimums.some(([line, floor, revision]) =>
    major === line && (minor > floor || (minor === floor && patch >= revision)));
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  if (!supportedNode(process.versions.node)) {
    console.error(`Use Node ${engines}. Update Node, then run npm ci.`);
    process.exit(1);
  }
  const python = spawnSync(process.platform === "win32" ? "python" : "python3", ["--version"], { encoding: "utf8" });
  console.log(`Node ${process.versions.node}; ${process.env.npm_config_user_agent ?? "npm: run npm --version"}; ${(python.stdout || python.stderr || "Python 3.11+ required").trim()}`);
}
