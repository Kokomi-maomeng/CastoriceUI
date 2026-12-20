import { defineConfig } from "vite";
import basicSsl from "@vitejs/plugin-basic-ssl";
import react from "@vitejs/plugin-react";

const qaCache = process.env.CASTORICEUI_QA_CACHE_NAME;
if (qaCache && !/^\.vite-qa-[a-z0-9_-]+$/.test(qaCache)) {
  throw new Error("Invalid QA cache directory name");
}

const apiTarget = process.env.CASTORICEUI_DEV_API_TARGET || "http://127.0.0.1:18080";
const parsedTarget = new URL(apiTarget);
const targetHostname = parsedTarget.hostname.replace(/^\[|\]$/g, "");
if (
  parsedTarget.protocol !== "http:" ||
  !["127.0.0.1", "::1", "localhost"].includes(targetHostname) ||
  parsedTarget.username ||
  parsedTarget.password ||
  parsedTarget.pathname !== "/" ||
  parsedTarget.search ||
  parsedTarget.hash
) {
  throw new Error("CASTORICEUI_DEV_API_TARGET must be an HTTP loopback URL");
}

export default defineConfig({
  cacheDir: qaCache ? `node_modules/${qaCache}` : undefined,
  plugins: [
    {
      name: "loopback-only",
      apply: "serve",
      configResolved({ server, preview }) {
        // Validate after CLI overrides. Both servers can forward authenticated API requests.
        for (const { host } of [server, preview]) {
          if (typeof host !== "string" || !["127.0.0.1", "::1", "localhost"].includes(host)) {
            throw new Error("CastoriceUI development and preview servers require a loopback host");
          }
        }
      },
    },
    basicSsl(),
    react(),
  ],
  preview: { host: "127.0.0.1" },
  server: {
    host: "127.0.0.1",
    https: {},
    proxy: {
      "/api": {
        target: apiTarget,
        changeOrigin: false,
      },
    },
  },
  build: {
    target: ["chrome111", "edge111", "firefox113", "safari16.4"],
    cssTarget: "safari16.4",
    sourcemap: false,
  },
});
