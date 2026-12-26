import type { ForgeCapabilities } from "./types";

export interface BackendProbeResult {
  readonly online: boolean;
  readonly capabilities: ForgeCapabilities | null;
  readonly error: string | null;
}

declare global {
  interface Window {
    __HERMES_SESSION_TOKEN__?: string;
    __HERMES_BASE_PATH__?: string;
    __HERMES_AUTH_REQUIRED__?: boolean;
  }
}

export function getSessionToken(): string {
  if (typeof window === "undefined") return "";
  return window.__HERMES_SESSION_TOKEN__ ?? "";
}

export async function probeForgeBackend(options?: {
  readonly fetchImpl?: typeof fetch;
  readonly timeoutMs?: number;
}): Promise<BackendProbeResult> {
  const fetchFn = options?.fetchImpl ?? globalThis.fetch;
  const timeoutMs = options?.timeoutMs ?? 2000;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const headers: Record<string, string> = { Accept: "application/json" };
    const token = getSessionToken();
    if (token) {
      headers["X-Hermes-Session-Token"] = token;
    }

    const res = await fetchFn("/api/forge/capabilities", {
      method: "GET",
      headers,
      signal: controller.signal,
    });
    if (!res.ok) {
      return {
        online: false,
        capabilities: null,
        error: `Backend responded with HTTP ${res.status}`,
      };
    }
    const raw = (await res.json()) as {
      version?: string;
      live?: boolean;
      features?: ForgeCapabilities["features"];
      default_project_path?: string;
    };
    if (!raw || raw.live !== true) {
      return {
        online: false,
        capabilities: null,
        error: "ForgeAI capabilities endpoint returned inactive state",
      };
    }

    return {
      online: true,
      error: null,
      capabilities: {
        version: raw.version ?? "1.0.0",
        live: true,
        features: {
          decisions: Boolean(raw.features?.decisions),
          gates: Boolean(raw.features?.gates),
          headroom: Boolean(raw.features?.headroom),
          kanban: Boolean(raw.features?.kanban),
          git: Boolean(raw.features?.git),
          ws: Boolean(raw.features?.ws),
        },
        defaultProjectPath: raw.default_project_path ?? ".",
      },
    };
  } catch (err) {
    return {
      online: false,
      capabilities: null,
      error: err instanceof Error ? err.message : "Could not reach local Hermes backend",
    };
  } finally {
    clearTimeout(timer);
  }
}
