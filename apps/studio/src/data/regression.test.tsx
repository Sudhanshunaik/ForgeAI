import { StrictMode } from "react";
import { describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { GatewayEvent, GatewayEventName, JsonRpcGatewayClient } from "@hermes/shared";
import { LiveHermesAdapter } from "./live-adapter";
import type { LiveHttpClient } from "./live-client";
import { createStudioApiClient } from "./studio-api";
import { StudioProvider, useStudio } from "./studio-context";
import type { ForgeCapabilities } from "./types";

const LIVE_CAPS: ForgeCapabilities = {
  version: "1.0.0",
  live: true,
  features: { decisions: true, gates: true, headroom: true, kanban: true, git: true, ws: true },
  defaultProjectPath: "/repo/forgeai",
};

function makeFakeGateway(initialState: "open" | "closed" = "open") {
  const handlers = new Map<string, Set<(ev: GatewayEvent) => void>>();
  const stateHandlers = new Set<(state: string) => void>();
  const requests: Array<{ method: string; params: unknown }> = [];
  let connState = initialState;

  const client = {
    get connectionState() {
      return connState;
    },
    on<K extends GatewayEventName>(type: K, fn: (ev: GatewayEvent<K>) => void) {
      const set = handlers.get(type) ?? new Set();
      set.add(fn as (ev: GatewayEvent) => void);
      handlers.set(type, set);
      return () => set.delete(fn as (ev: GatewayEvent) => void);
    },
    onState(fn: (state: string) => void) {
      stateHandlers.add(fn);
      return () => stateHandlers.delete(fn);
    },
    connect: vi.fn(async () => {
      connState = "open";
      for (const fn of stateHandlers) fn("open");
    }),
    close: vi.fn(() => {
      connState = "closed";
      for (const fn of stateHandlers) fn("closed");
    }),
    request: vi.fn(async (method: string, params?: unknown) => {
      requests.push({ method, params });
      if (method === "session.create") return { session_id: "live-sid-1" };
      if (method === "session.resume") return { session_id: "resumed-sid-9" };
      return { ok: true };
    }),
  };

  return {
    client: client as unknown as JsonRpcGatewayClient,
    requests,
    emit(ev: GatewayEvent) {
      for (const fn of handlers.get(ev.type) ?? []) fn(ev);
    },
    dropSocket() {
      connState = "closed";
      for (const fn of stateHandlers) fn("closed");
    },
  };
}

function makeHttp(getImpl: (path: string) => Promise<unknown>): LiveHttpClient {
  return {
    getJson: vi.fn(getImpl) as LiveHttpClient["getJson"],
    postJson: vi.fn().mockResolvedValue({ results: [] }) as LiveHttpClient["postJson"],
    putJson: vi.fn().mockResolvedValue({ ok: true }) as LiveHttpClient["putJson"],
    patchJson: vi.fn().mockResolvedValue({ ok: true }) as LiveHttpClient["patchJson"],
    deleteJson: vi.fn().mockResolvedValue({ ok: true }) as LiveHttpClient["deleteJson"],
    buildWsUrl: vi.fn().mockResolvedValue("ws://localhost:5174/api/ws?token=abc"),
  };
}

function StrictModeChatHarness() {
  const { snapshot, sendMessage } = useStudio();
  return (
    <div>
      <span data-testid="conn">{snapshot.connectionState}</span>
      <span data-testid="count">{snapshot.messages.length}</span>
      <span data-testid="last">{snapshot.messages.at(-1)?.text ?? ""}</span>
      <button onClick={() => void sendMessage("hello from strict mode")}>Send</button>
    </div>
  );
}

describe("AI Regression Suite (BUG-R1 through BUG-R9)", () => {
  it("BUG-R1 regression: StudioProvider survives React StrictMode double-effect and delivers chat messages", async () => {
    const user = userEvent.setup();
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const url = String(input);
      if (url.includes("/api/forge/capabilities")) {
        return {
          ok: true,
          json: async () => ({
            version: "1.0.0",
            live: true,
            features: { decisions: true, gates: true, headroom: false, kanban: false, git: false, ws: false },
            default_project_path: "/repo/forgeai",
          }),
        } as Response;
      }
      if (url.includes("/api/forge/decisions/recall")) {
        return {
          ok: true,
          json: async () => ({ source: "local", query: "hello", results: [] }),
        } as Response;
      }
      return { ok: true, json: async () => ({}) } as Response;
    });

    try {
      render(
        <StrictMode>
          <StudioProvider>
            <StrictModeChatHarness />
          </StudioProvider>
        </StrictMode>,
      );

      await waitFor(() => {
        expect(screen.getByTestId("conn")).toHaveTextContent("online");
      });

      const before = Number(screen.getByTestId("count").textContent);
      await user.click(screen.getByRole("button", { name: "Send" }));

      await waitFor(() => {
        expect(Number(screen.getByTestId("count").textContent)).toBeGreaterThan(before);
      });
    } finally {
      fetchSpy.mockRestore();
    }
  });

  it("BUG-R2 regression: selectThread calls session.resume over WS and reconnects when socket dropped", async () => {
    const gw = makeFakeGateway("closed");
    const http = makeHttp(async (path) => {
      if (path.startsWith("/api/sessions?")) {
        return {
          sessions: [{ id: "20261223_170744_f7339c", title: "Old Sprint", profile: "manager", message_count: 2 }],
        };
      }
      if (path.includes("/messages?")) {
        return { messages: [{ role: "user", content: "hi" }] };
      }
      return {};
    });

    const adapter = new LiveHermesAdapter({
      capabilities: LIVE_CAPS,
      httpClient: http,
      gatewayClient: gw.client,
      autoConnect: false,
    });
    await adapter.hydrate(LIVE_CAPS);
    gw.dropSocket();

    await adapter.selectThread("20261223_170744_f7339c");
    expect(gw.requests.some((r) => r.method === "session.resume")).toBe(true);

    await adapter.sendMessage("continue sprint");
    const submitCall = gw.requests.find((r) => r.method === "prompt.submit");
    expect(submitCall?.params).toEqual(expect.objectContaining({ session_id: "resumed-sid-9" }));
    adapter.dispose();
  });

  it("BUG-R3 regression: parses real /api/plugins/kanban/board columns[].tasks[] payload", async () => {
    const gw = makeFakeGateway("open");
    const http = makeHttp(async (path) => {
      if (path === "/api/plugins/kanban/board") {
        return {
          columns: [
            { name: "todo", tasks: [{ id: "t_1", title: "Design API", assignee: "architect" }] },
            { name: "running", tasks: [{ id: "t_2", title: "Build UI", assignee: "frontend" }] },
            { name: "blocked", tasks: [{ id: "t_3", title: "Fix arrows", assignee: "qa", blocked_by: ["t_2"] }] },
            { name: "done", tasks: [{ id: "t_4", title: "Init repo", assignee: "devops" }] },
          ],
        };
      }
      return {};
    });

    const adapter = new LiveHermesAdapter({
      capabilities: LIVE_CAPS,
      httpClient: http,
      gatewayClient: gw.client,
      autoConnect: false,
    });
    await adapter.refresh();

    const cards = adapter.getSnapshot().kanbanCards;
    expect(cards).toHaveLength(4);
    expect(cards.find((c) => c.id === "t_2")?.column).toBe("in_progress");
    expect(cards.find((c) => c.id === "t_3")?.column).toBe("review");
    expect(cards.find((c) => c.id === "t_4")?.column).toBe("done");
    adapter.dispose();
  });

  it("BUG-R4 & BUG-R5 regression: maps real /api/model/options (slug/name) and byte-based /api/local-models/hardware", async () => {
    const http = makeHttp(async (path) => {
      if (path.startsWith("/api/model/options")) {
        return {
          providers: [
            { slug: "openrouter", name: "OpenRouter", is_current: true, models: ["deepseek/deepseek-v4"] },
            { slug: "nous", name: "Nous Portal", is_current: false, models: ["claude-sonnet"] },
          ],
        };
      }
      if (path === "/api/local-models/hardware") {
        return {
          uma: true,
          vram_total_bytes: 16 * 1024 ** 3,
          vram_used_bytes: 4 * 1024 ** 3,
          ram_total_bytes: 16 * 1024 ** 3,
          gpu_name: null,
        };
      }
      if (path === "/api/local-models/status") {
        return { server_running: true, active_model_id: "qwen-2.5-coder" };
      }
      return {};
    });

    const api = createStudioApiClient(http);
    const providers = await api.getModelOptions();
    expect(providers[0]).toEqual({
      id: "openrouter",
      label: "OpenRouter",
      configured: true,
      models: ["deepseek/deepseek-v4"],
    });

    const hw = await api.getLocalModelHardware();
    expect(hw.vramTotalGb).toBe(16);
    expect(hw.vramUsedGb).toBe(4);
    expect(hw.ramTotalGb).toBe(16);
    expect(hw.runtimeRunning).toBe(true);
    expect(hw.activeModel).toBe("qwen-2.5-coder");
  });

  it("BUG-R6 & BUG-R7 regression: maps real /api/git/status (unstaged) and /api/git/review/list (added/removed)", async () => {
    const http = makeHttp(async (path) => {
      if (path.startsWith("/api/git/status")) {
        return { branch: "main", staged: 0, unstaged: 14, untracked: 11, changed: 14 };
      }
      if (path.startsWith("/api/git/review/list")) {
        return { files: [{ path: ".gitignore", added: 3, removed: 1, status: "M", staged: false }] };
      }
      return {};
    });

    const api = createStudioApiClient(http);
    const st = await api.getGitStatus("/repo/forgeai");
    expect(st.modified).toBe(14);
    expect(st.clean).toBe(false);

    const files = await api.listGitReviewFiles("/repo/forgeai");
    expect(files[0]?.additions).toBe(3);
    expect(files[0]?.deletions).toBe(1);
  });

  it("BUG-R9 regression: clears busy if WS drops mid-turn and reflects thinking.delta / status.update", async () => {
    const gw = makeFakeGateway("open");
    const http = makeHttp(async () => ({}));
    const adapter = new LiveHermesAdapter({
      capabilities: LIVE_CAPS,
      httpClient: http,
      gatewayClient: gw.client,
      autoConnect: false,
    });
    await adapter.hydrate(LIVE_CAPS);
    await adapter.sendMessage("check status");
    expect(adapter.getSnapshot().busy).toBe(true);

    gw.emit({
      type: "thinking.delta",
      session_id: "live-sid-1",
      payload: { text: "deliberating..." } as never,
    });
    expect(adapter.getSnapshot().agents.manager.statusLabel).toContain("deliberating");

    // Socket closes mid-turn -> busy must recover instead of freezing composer forever
    gw.dropSocket();
    expect(adapter.getSnapshot().busy).toBe(false);
    adapter.dispose();
  });
});
