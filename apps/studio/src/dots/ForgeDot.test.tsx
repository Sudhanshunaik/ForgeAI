import fs from "node:fs";
import path from "node:path";
import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import {
  AGENT_DOT_REGISTRY,
  AGENT_PROFILE_IDS,
  ForgeDot,
  resolveDotAssetUrl,
  type AgentPresenceState,
  type DotSize,
} from "./index";

const publicDir = path.resolve(process.cwd(), "public");
const profilesDir = path.resolve(process.cwd(), "../../agent-profiles");

describe("AGENT_DOT_REGISTRY contract", () => {
  it("covers all 13 agent-profiles directories exhaustively", () => {
    const diskProfiles = fs
      .readdirSync(profilesDir, { withFileTypes: true })
      .filter((entry) => entry.isDirectory())
      .map((entry) => entry.name)
      .sort();
    expect([...AGENT_PROFILE_IDS].sort()).toEqual(diskProfiles);
  });

  it("maps every agent to an existing <= 40 KB WebP asset on disk", () => {
    for (const id of AGENT_PROFILE_IDS) {
      const meta = AGENT_DOT_REGISTRY[id];
      expect(meta.accentHex).toMatch(/^#[0-9a-f]{6}$/i);
      const assetPath = path.join(publicDir, meta.avatarFile);
      expect(fs.existsSync(assetPath)).toBe(true);
      const stat = fs.statSync(assetPath);
      expect(stat.size).toBeGreaterThan(1024);
      expect(stat.size).toBeLessThanOrEqual(40 * 1024);
    }
  });

  it("resolves asset URLs safely with and without trailing slashes", () => {
    expect(resolveDotAssetUrl("manager", "./")).toBe("./dots/manager.webp");
    expect(resolveDotAssetUrl("frontend", "/ForgeAI")).toBe("/ForgeAI/dots/frontend.webp");
  });
});

describe("<ForgeDot /> component", () => {
  const allStates: readonly AgentPresenceState[] = [
    "idle",
    "thinking",
    "working",
    "awaiting_gate",
    "passed",
    "error",
  ];
  const allSizes: readonly DotSize[] = ["xs", "sm", "md", "lg", "xl"];

  it("renders accessible labels across all 6 presence states", () => {
    for (const state of allStates) {
      const { unmount } = render(<ForgeDot agentId="frontend" state={state} size="md" />);
      const el = screen.getByRole("img");
      expect(el).toHaveAttribute("data-agent-id", "frontend");
      expect(el).toHaveAttribute("data-agent-state", state);
      expect(el.getAttribute("aria-label")).toContain("Frontend Engineer");
      unmount();
    }
  });

  it("renders all 5 size variants", () => {
    for (const size of allSizes) {
      const { unmount } = render(<ForgeDot agentId="manager" state="working" size={size} />);
      expect(screen.getByRole("img")).toBeInTheDocument();
      unmount();
    }
  });

  it("falls back cleanly to DotFallbackSvg for every agent silhouette on image error", () => {
    for (const id of AGENT_PROFILE_IDS) {
      const { container, unmount } = render(<ForgeDot agentId={id} state="passed" size="lg" />);
      const img = container.querySelector("img");
      expect(img).not.toBeNull();
      fireEvent.error(img!);
      expect(screen.getByTestId("dot-fallback-svg")).toBeInTheDocument();
      unmount();
    }
  });

  it("respects prefers-reduced-motion without crashing", async () => {
    vi.spyOn(window, "matchMedia").mockImplementation(
      (query) =>
        ({
          matches: query.includes("reduced-motion"),
          media: query,
          onchange: null,
          addListener: vi.fn(),
          removeListener: vi.fn(),
          addEventListener: vi.fn(),
          removeEventListener: vi.fn(),
          dispatchEvent: vi.fn(),
        }) as MediaQueryList,
    );
    render(<ForgeDot agentId="backend" state="awaiting_gate" size="md" />);
    expect(screen.getByRole("img")).toHaveAttribute("data-agent-state", "awaiting_gate");
    vi.restoreAllMocks();
  });
});
