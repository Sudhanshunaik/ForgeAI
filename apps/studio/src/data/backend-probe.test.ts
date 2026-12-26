import { describe, expect, it, vi } from "vitest";
import { probeForgeBackend } from "./backend-probe";

describe("probeForgeBackend", () => {
  it("resolves online capabilities when backend responds live=true", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        version: "2.0.0",
        live: true,
        features: { decisions: true, gates: true, headroom: true, kanban: false, git: true, ws: true },
        default_project_path: "/repo/forgeai",
      }),
    });

    const res = await probeForgeBackend({ fetchImpl: fetchMock as unknown as typeof fetch });
    expect(res.online).toBe(true);
    expect(res.capabilities?.defaultProjectPath).toBe("/repo/forgeai");
    expect(res.capabilities?.features.kanban).toBe(false);
    expect(res.error).toBeNull();
  });

  it("returns offline cleanly when server returns non-OK or throws network error", async () => {
    const httpErr = vi.fn().mockResolvedValue({ ok: false, status: 503 });
    const res1 = await probeForgeBackend({ fetchImpl: httpErr as unknown as typeof fetch });
    expect(res1.online).toBe(false);
    expect(res1.error).toContain("503");

    const netErr = vi.fn().mockRejectedValue(new Error("ECONNREFUSED"));
    const res2 = await probeForgeBackend({ fetchImpl: netErr as unknown as typeof fetch });
    expect(res2.online).toBe(false);
    expect(res2.error).toContain("ECONNREFUSED");
  });
});
