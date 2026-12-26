import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { LiveHermesAdapter } from "./live-adapter";
import { StudioProvider, useStudio } from "./studio-context";
import type { ForgeCapabilities } from "./types";

const CAPS: ForgeCapabilities = {
  version: "1.0.0",
  live: true,
  features: { decisions: true, gates: true, headroom: true, kanban: true, git: true, ws: true },
  defaultProjectPath: "/workspace/forge",
};

function ProbeConsumer() {
  const { snapshot, createThread } = useStudio();
  return (
    <div>
      <span data-testid="conn">{snapshot.connectionState}</span>
      <span data-testid="agent">{snapshot.activeChatAgentId}</span>
      <button onClick={() => void createThread("researcher")}>SideChat</button>
    </div>
  );
}

describe("StudioProvider & useStudio", () => {
  it("streams live snapshot updates via useSyncExternalStore", async () => {
    const user = userEvent.setup();
    const adapter = new LiveHermesAdapter({
      capabilities: CAPS,
      autoConnect: false,
      httpClient: {
        getJson: vi.fn().mockResolvedValue({}),
        postJson: vi.fn().mockResolvedValue({}),
        putJson: vi.fn().mockResolvedValue({}),
        patchJson: vi.fn().mockResolvedValue({}),
        deleteJson: vi.fn().mockResolvedValue({}),
        buildWsUrl: vi.fn().mockResolvedValue(null),
      },
    });

    render(
      <StudioProvider adapterOverride={adapter} disableProbe>
        <ProbeConsumer />
      </StudioProvider>,
    );

    expect(screen.getByTestId("conn")).toHaveTextContent("online");
    expect(screen.getByTestId("agent")).toHaveTextContent("manager");

    await user.click(screen.getByRole("button", { name: "SideChat" }));
    expect(screen.getByTestId("agent")).toHaveTextContent("researcher");
    adapter.dispose();
  });

  it("throws an explicit error when useStudio is called outside StudioProvider", () => {
    expect(() => render(<ProbeConsumer />)).toThrow("StudioProvider");
  });
});
