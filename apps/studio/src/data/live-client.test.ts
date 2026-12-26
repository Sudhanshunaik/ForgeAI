import { describe, expect, it, vi } from "vitest";
import { createLiveHttpClient } from "./live-client";

describe("createLiveHttpClient", () => {
  it("attaches X-Hermes-Session-Token on GET/POST/PUT/PATCH/DELETE and extracts JSON error details", async () => {
    window.__HERMES_SESSION_TOKEN__ = "tok-99";
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({ ok: true, json: async () => ({ a: 1 }) })
      .mockResolvedValueOnce({ ok: true, json: async () => ({ b: 2 }) })
      .mockResolvedValueOnce({ ok: true, json: async () => ({ p: 4 }) })
      .mockResolvedValueOnce({ ok: true, json: async () => ({ c: 3 }) })
      .mockResolvedValueOnce({ ok: true, json: async () => ({ d: 5 }) })
      .mockResolvedValueOnce({
        ok: false,
        status: 500,
        text: async () => JSON.stringify({ detail: "Gateway down" }),
      });

    const client = createLiveHttpClient(fetchMock as unknown as typeof fetch);
    expect(await client.getJson("/api/forge/gates")).toEqual({ a: 1 });
    expect(await client.postJson("/api/forge/decisions/recall", { query: "x" })).toEqual({ b: 2 });
    expect(await client.putJson("/api/skills/toggle", { name: "x", enabled: true })).toEqual({ p: 4 });
    expect(await client.patchJson("/api/forge/decisions/1/status", { status: "APPROVED" })).toEqual({ c: 3 });
    expect(await client.deleteJson("/api/webhooks/foo")).toEqual({ d: 5 });

    const firstCallHeaders = fetchMock.mock.calls[0]?.[1]?.headers as Record<string, string>;
    expect(firstCallHeaders["X-Hermes-Session-Token"]).toBe("tok-99");

    await expect(client.getJson("/api/fail")).rejects.toThrow("Gateway down");

    const wsUrl = await client.buildWsUrl("/api/ws", { channel: "forge" });
    expect(wsUrl).toContain("token=tok-99");
    expect(wsUrl).toContain("channel=forge");

    delete window.__HERMES_SESSION_TOKEN__;
    expect(await client.buildWsUrl("/api/ws")).toBeNull();
  });
});
