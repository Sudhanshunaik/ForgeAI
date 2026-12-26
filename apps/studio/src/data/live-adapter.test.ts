import { describe, expect, it, vi } from "vitest";
import type { GatewayEvent, GatewayEventName, JsonRpcGatewayClient } from "@hermes/shared";
import { LiveHermesAdapter } from "./live-adapter";
import type { LiveHttpClient } from "./live-client";
import type { ForgeCapabilities } from "./types";

const BASE_CAPS: ForgeCapabilities = {
  version: "1.0.0",
  live: true,
  features: { decisions: true, gates: true, headroom: true, kanban: true, git: true, ws: true },
  defaultProjectPath: "/workspace/forge-live",
};

function createFakeGateway() {
  const handlers = new Map<string, Set<(ev: GatewayEvent) => void>>();
  const requests: Array<{ method: string; params: unknown }> = [];

  const client = {
    connectionState: "open" as const,
    on<K extends GatewayEventName>(type: K, fn: (ev: GatewayEvent<K>) => void) {
      const set = handlers.get(type) ?? new Set();
      set.add(fn as (ev: GatewayEvent) => void);
      handlers.set(type, set);
      return () => set.delete(fn as (ev: GatewayEvent) => void);
    },
    onState: vi.fn(() => () => {}),
    connect: vi.fn().mockResolvedValue(undefined),
    close: vi.fn(),
    request: vi.fn(async (method: string, params?: unknown) => {
      requests.push({ method, params });
      if (method === "session.create" || method === "session.resume") {
        return { session_id: `sess-${requests.length}` };
      }
      return { ok: true };
    }),
  };

  function emit(ev: GatewayEvent) {
    for (const fn of handlers.get(ev.type) ?? []) {
      fn(ev);
    }
  }

  return { client: client as unknown as JsonRpcGatewayClient, emit, requests };
}

function createFakeHttp(): LiveHttpClient {
  return {
    getJson: vi.fn(async (path: string) => {
      if (path.startsWith("/api/forge/gates")) {
        return {
          gates: [
            {
              number: 0,
              id: "gate-0",
              name: "Requirement Intake & Scope",
              owner_agent: "manager",
              status: "approved",
              summary: "Done",
              artifacts: [],
              decision_ids: [],
              feedback_history: [],
            },
            {
              number: 3,
              id: "gate-3",
              name: "Visual & UX Inspection",
              owner_agent: "frontend",
              status: "awaiting_review",
              summary: "Modal ready",
              artifacts: [],
              decision_ids: ["DECISION-104"],
              feedback_history: [],
            },
          ],
        };
      }
      if (path.startsWith("/api/forge/decisions")) {
        return {
          decisions: [
            {
              decision_id: "DECISION-104",
              agent: "System Architect",
              phase_gate: "Gate 1",
              title: "SHA-256 Token Hashing",
              chosen_option: "Option C",
              rationale: "No Redis needed",
              human_review_status: { status: "APPROVED" },
            },
          ],
        };
      }
      if (path === "/api/forge/headroom/metrics") {
        return { online: true, tokens_saved: 4100, savings_pct: 41.0 };
      }
      if (path.startsWith("/api/git/worktrees")) {
        return { worktrees: [{ branch: "feat/backend-invites", path: "/tmp/wt-be" }] };
      }
      if (path === "/api/plugins/kanban/board") {
        throw new Error("Kanban plugin disabled");
      }
      if (path.startsWith("/api/chat/workspaces")) {
        return {
          default_cwd: "/workspace/forge-live",
          repos: [{ root: "/workspace/other-repo", label: "other-repo", sessions: 2 }],
        };
      }
      if (path.startsWith("/api/sessions?")) {
        return {
          sessions: [
            { id: "s-mgr", title: "Auth Sprint", profile: "manager", message_count: 4, last_active: 100 },
            { id: "s-res", title: "RFC Recon", profile: "researcher", message_count: 2, last_active: 99 },
          ],
        };
      }
      if (path.includes("/messages?")) {
        return {
          messages: [{ role: "user", content: "Check RFC" }, { role: "assistant", content: "Done" }],
        };
      }
      if (path === "/api/model/info") {
        return { model: "deepseek-v4-flash", provider: "local", effective_context_length: 128000 };
      }
      if (path.includes("/soul")) {
        return { content: "- Owns backend endpoints\n- Runs unit tests" };
      }
      if (path.includes("/permissions")) {
        return { permissions: [{ action: "edit", resource: "src/api/**", effect: "allow" }] };
      }
      return {};
    }) as LiveHttpClient["getJson"],
    postJson: vi.fn(async (path: string) => {
      if (path.includes("/review")) {
        return {
          gates: [
            {
              number: 3,
              id: "gate-3",
              name: "Visual & UX Inspection",
              owner_agent: "frontend",
              status: "approved",
              summary: "Approved",
              artifacts: [],
              decision_ids: ["DECISION-104"],
              feedback_history: [],
            },
          ],
        };
      }
      if (path === "/api/forge/decisions/recall") {
        return {
          source: "local",
          query: "sha256",
          results: [{ decision_id: "DECISION-104", title: "SHA-256 Token Hashing", rationale: "No Redis" }],
        };
      }
      return {};
    }) as LiveHttpClient["postJson"],
    putJson: vi.fn().mockResolvedValue({ ok: true }) as LiveHttpClient["putJson"],
    patchJson: vi.fn().mockResolvedValue({ ok: true }) as LiveHttpClient["patchJson"],
    deleteJson: vi.fn().mockResolvedValue({ ok: true }) as LiveHttpClient["deleteJson"],
    buildWsUrl: vi.fn().mockResolvedValue("ws://127.0.0.1:9119/api/ws?token=abc"),
  };
}

describe("LiveHermesAdapter", () => {
  it("hydrates workspaces, sessions, forge-api, and handles streaming, Side Chats, and Gate reviews", async () => {
    const gw = createFakeGateway();
    const http = createFakeHttp();
    const adapter = new LiveHermesAdapter({
      capabilities: BASE_CAPS,
      httpClient: http,
      gatewayClient: gw.client,
      autoConnect: false,
    });

    await adapter.hydrate(BASE_CAPS);
    const snap = adapter.getSnapshot();
    expect(snap.connectionState).toBe("online");
    expect(snap.headroom.savingsPct).toBe(41.0);
    expect(snap.modelLabel).toBe("deepseek-v4-flash");
    expect(snap.workspaces).toHaveLength(2);
    expect(snap.threads).toHaveLength(2);
    expect(snap.threads.find((t) => t.id === "s-res")?.isSideChat).toBe(true);
    expect(snap.decisions[0]?.decision_id).toBe("DECISION-104");
    expect(snap.worktrees[0]?.agentId).toBe("backend");
    expect(snap.kanbanCards).toEqual([]);

    // Subagent events update plush dot presence
    gw.emit({ type: "subagent.start", payload: { role: "frontend", tool: "vite" } as never });
    expect(adapter.getSnapshot().agents.frontend.state).toBe("working");
    gw.emit({ type: "subagent.complete", payload: { role: "frontend" } as never });
    expect(adapter.getSnapshot().agents.frontend.state).toBe("passed");

    // Streaming delta + complete
    gw.emit({ type: "message.delta", payload: { text: "Hello " } as never });
    gw.emit({ type: "message.delta", payload: { text: "engineer!" } as never });
    expect(adapter.getSnapshot().messages.at(-1)?.text).toBe("Hello engineer!");
    gw.emit({ type: "message.complete", payload: {} as never });
    expect(adapter.getSnapshot().busy).toBe(false);

    // Side Chat creation switches activeChatAgentId to specialist Dot
    await adapter.createThread("researcher", "Auth RFC Side Chat");
    expect(adapter.getSnapshot().activeChatAgentId).toBe("researcher");
    expect(adapter.getSnapshot().threads[0]?.isSideChat).toBe(true);

    // Selecting an existing thread loads message history
    await adapter.selectThread("s-res");
    expect(adapter.getSnapshot().messages.some((m) => m.text === "Check RFC")).toBe(true);

    // Deleting a thread removes it cleanly
    await adapter.deleteThread("s-res");
    expect(adapter.getSnapshot().threads.some((t) => t.id === "s-res")).toBe(false);

    // Project path switching updates workspace context
    await adapter.setProjectPath("/workspace/other-repo");
    expect(adapter.getSnapshot().sprintName).toBe("other-repo");

    // Gate review persists via forge-api AND forwards prompt into WS session
    await adapter.reviewGate(3, "approve", "Looks sharp");
    expect(http.postJson).toHaveBeenCalledWith(
      "/api/forge/gates/3/review",
      expect.objectContaining({ action: "approve" }),
    );
    expect(gw.requests.some((r) => r.method === "prompt.submit")).toBe(true);

    // Recall & Peek (reading real backend `permissions` key)
    const recall = await adapter.recallDecisions("sha256");
    expect(recall.results[0]?.decision_id).toBe("DECISION-104");
    const peek = await adapter.peekAgent("backend");
    expect(peek.soulOwns[0]).toContain("Owns backend");
    expect(peek.permissions[0]?.effect).toBe("allow");

    adapter.dispose();
  });

  it("transitions to offline state cleanly when reconnect probe fails", async () => {
    const fetchMock = vi.fn().mockRejectedValue(new Error("Connection refused"));
    const adapter = new LiveHermesAdapter({
      autoConnect: false,
      fetchImpl: fetchMock as unknown as typeof fetch,
    });

    await adapter.reconnect();
    expect(adapter.getSnapshot().connectionState).toBe("offline");
    expect(adapter.getSnapshot().connectionError).toContain("Connection refused");
    adapter.dispose();
  });
});
