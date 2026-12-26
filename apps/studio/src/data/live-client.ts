import { buildHermesWebSocketUrl } from "@hermes/shared";
import { getSessionToken } from "./backend-probe";

export interface LiveHttpClient {
  getJson<T>(path: string): Promise<T>;
  postJson<T>(path: string, body?: unknown): Promise<T>;
  putJson<T>(path: string, body?: unknown): Promise<T>;
  patchJson<T>(path: string, body?: unknown): Promise<T>;
  deleteJson<T>(path: string, body?: unknown): Promise<T>;
  buildWsUrl(path: string, extraQuery?: Record<string, string>): Promise<string | null>;
}

function authHeaders(extra?: Record<string, string>): HeadersInit {
  const headers: Record<string, string> = {
    Accept: "application/json",
    ...extra,
  };
  const token = getSessionToken();
  if (token) {
    headers["X-Hermes-Session-Token"] = token;
  }
  return headers;
}

export function createLiveHttpClient(fetchImpl: typeof fetch = globalThis.fetch): LiveHttpClient {
  async function requestJson<T>(path: string, init: RequestInit): Promise<T> {
    const res = await fetchImpl(path, init);
    if (!res.ok) {
      let detail = `HTTP ${res.status} on ${path}`;
      try {
        const text = await res.text();
        if (text) {
          const parsed = JSON.parse(text) as { detail?: string; error?: string };
          detail = parsed.detail ?? parsed.error ?? detail;
        }
      } catch {
        // Keep status fallback when response body is not JSON
      }
      throw new Error(detail);
    }
    return (await res.json()) as T;
  }

  return {
    getJson<T>(path: string): Promise<T> {
      return requestJson<T>(path, { method: "GET", headers: authHeaders() });
    },
    postJson<T>(path: string, body?: unknown): Promise<T> {
      return requestJson<T>(path, {
        method: "POST",
        headers: authHeaders({ "Content-Type": "application/json" }),
        body: body === undefined ? "{}" : JSON.stringify(body),
      });
    },
    putJson<T>(path: string, body?: unknown): Promise<T> {
      return requestJson<T>(path, {
        method: "PUT",
        headers: authHeaders({ "Content-Type": "application/json" }),
        body: body === undefined ? "{}" : JSON.stringify(body),
      });
    },
    patchJson<T>(path: string, body?: unknown): Promise<T> {
      return requestJson<T>(path, {
        method: "PATCH",
        headers: authHeaders({ "Content-Type": "application/json" }),
        body: body === undefined ? "{}" : JSON.stringify(body),
      });
    },
    deleteJson<T>(path: string, body?: unknown): Promise<T> {
      return requestJson<T>(path, {
        method: "DELETE",
        headers: authHeaders(body === undefined ? undefined : { "Content-Type": "application/json" }),
        body: body === undefined ? undefined : JSON.stringify(body),
      });
    },
    async buildWsUrl(path: string, extraQuery?: Record<string, string>): Promise<string | null> {
      const token = getSessionToken();
      let authParam: readonly [string, string] | null = token ? (["token", token] as const) : null;
      if (typeof window !== "undefined" && window.__HERMES_AUTH_REQUIRED__) {
        try {
          const ticketRes = await requestJson<{ ticket?: string }>("/api/auth/ws-ticket", {
            method: "POST",
            headers: authHeaders(),
          });
          if (ticketRes.ticket) {
            authParam = ["ticket", ticketRes.ticket] as const;
          }
        } catch {
          return null;
        }
      }
      if (!authParam) return null;
      const base = buildHermesWebSocketUrl({
        authParam,
        basePath: typeof window !== "undefined" ? (window.__HERMES_BASE_PATH__ ?? "") : "",
        path,
      });
      if (!extraQuery || Object.keys(extraQuery).length === 0) return base;
      const url = new URL(base);
      for (const [k, v] of Object.entries(extraQuery)) {
        url.searchParams.set(k, v);
      }
      return url.toString();
    },
  };
}
