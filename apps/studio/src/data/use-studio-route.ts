import { useCallback, useEffect, useState } from "react";
import type { StudioSection } from "./types";

const VALID_SECTIONS: readonly StudioSection[] = [
  "chats",
  "agents",
  "projects",
  "plugins",
  "automations",
  "settings",
];

export interface StudioRoute {
  readonly section: StudioSection;
  readonly subTab: string | null;
}

export function parseStudioHash(hash: string): StudioRoute {
  const clean = hash.replace(/^#\/?/, "").trim();
  const [rawSection, rawSub] = clean.split("/").filter(Boolean);
  const section = (VALID_SECTIONS as readonly string[]).includes(rawSection ?? "")
    ? (rawSection as StudioSection)
    : "chats";
  return { section, subTab: rawSub ?? null };
}

export function formatStudioHash(section: StudioSection, subTab?: string | null): string {
  return subTab ? `#/${section}/${subTab}` : `#/${section}`;
}

export function useStudioRoute(): {
  readonly route: StudioRoute;
  readonly navigate: (section: StudioSection, subTab?: string | null) => void;
} {
  const [route, setRoute] = useState<StudioRoute>(() =>
    typeof window === "undefined" ? { section: "chats", subTab: null } : parseStudioHash(window.location.hash),
  );

  useEffect(() => {
    const onHashChange = () => {
      setRoute(parseStudioHash(window.location.hash));
    };
    window.addEventListener("hashchange", onHashChange);
    return () => window.removeEventListener("hashchange", onHashChange);
  }, []);

  const navigate = useCallback((section: StudioSection, subTab?: string | null) => {
    const next: StudioRoute = { section, subTab: subTab ?? null };
    setRoute(next);
    if (typeof window !== "undefined") {
      const targetHash = formatStudioHash(section, subTab);
      if (window.location.hash !== targetHash) {
        window.history.pushState(null, "", targetHash);
      }
    }
  }, []);

  return { route, navigate };
}
