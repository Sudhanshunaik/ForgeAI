import path from "node:path";
import { fileURLToPath } from "node:url";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig, type Plugin } from "vite";

const configDir = fileURLToPath(new URL(".", import.meta.url));
const BACKEND = process.env.HERMES_DASHBOARD_URL ?? "http://127.0.0.1:9119";

/**
 * In local dev, fetch Hermes dashboard's ephemeral session token from the
 * running FastAPI server so Studio auto-authenticates against /api/* and /api/ws.
 */
function hermesDevToken(): Plugin {
  const TOKEN_RE = /window\.__HERMES_SESSION_TOKEN__\s*=\s*"([^"]+)"/;
  const AUTH_REQ_RE = /window\.__HERMES_AUTH_REQUIRED__\s*=\s*(true|false)/;

  return {
    name: "forgeai:dev-session-token",
    apply: "serve",
    async transformIndexHtml() {
      try {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 800);
        const res = await fetch(BACKEND, {
          headers: { accept: "text/html" },
          signal: controller.signal,
        });
        clearTimeout(timer);
        const html = await res.text();
        const tokenMatch = html.match(TOKEN_RE);
        if (!tokenMatch) return [];
        const authReqMatch = html.match(AUTH_REQ_RE);
        const lines = [
          `window.__HERMES_SESSION_TOKEN__=${JSON.stringify(tokenMatch[1])};`,
          authReqMatch ? `window.__HERMES_AUTH_REQUIRED__=${authReqMatch[1]};` : "",
        ].filter(Boolean);
        return [{ tag: "script", children: lines.join("\n"), injectTo: "head-prepend" }];
      } catch {
        return [];
      }
    },
  };
}

export default defineConfig({
  base: process.env.VITE_BASE_PATH ?? "./",
  plugins: [react(), tailwindcss(), hermesDevToken()],
  resolve: {
    alias: {
      "@": path.resolve(configDir, "./src"),
      "@hermes/shared": path.resolve(configDir, "../shared/src/index.ts"),
    },
  },
  server: {
    port: 5174,
    proxy: {
      "/api": {
        target: BACKEND,
        ws: true,
      },
    },
  },
  build: {
    outDir: "dist",
    emptyOutDir: true,
  },
});
