import { describe, expect, it } from "vitest";
import { formatStudioHash, parseStudioHash } from "./use-studio-route";

describe("use-studio-route helpers", () => {
  it("parses valid section and sub-tab hashes and defaults unknown paths to chats", () => {
    expect(parseStudioHash("#/plugins/mcp")).toEqual({ section: "plugins", subTab: "mcp" });
    expect(parseStudioHash("#/settings/models")).toEqual({ section: "settings", subTab: "models" });
    expect(parseStudioHash("#/agents")).toEqual({ section: "agents", subTab: null });
    expect(parseStudioHash("#/unknown-page")).toEqual({ section: "chats", subTab: null });
    expect(parseStudioHash("")).toEqual({ section: "chats", subTab: null });
  });

  it("formats canonical hash routes", () => {
    expect(formatStudioHash("automations", "webhooks")).toBe("#/automations/webhooks");
    expect(formatStudioHash("projects")).toBe("#/projects");
  });
});
