import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import type { AgentProfileId } from "@/dots";
import { LiveHermesAdapter } from "./live-adapter";
import { createLiveHttpClient } from "./live-client";
import { createStudioApiClient, type StudioApiClient } from "./studio-api";
import type {
  AgentPeekData,
  DecisionRecallResult,
  GateNumber,
  StudioDataAdapter,
  StudioSnapshot,
} from "./types";

export interface StudioContextValue {
  readonly snapshot: StudioSnapshot;
  readonly api: StudioApiClient;
  readonly reconnect: () => Promise<void>;
  readonly refresh: () => Promise<void>;
  readonly setProjectPath: (path: string) => Promise<void>;
  readonly selectThread: (threadId: string) => Promise<void>;
  readonly createThread: (agentId: AgentProfileId, title?: string) => Promise<void>;
  readonly deleteThread: (threadId: string) => Promise<void>;
  readonly sendMessage: (text: string) => Promise<void>;
  readonly reviewGate: (
    gateNumber: GateNumber,
    action: "approve" | "request_changes",
    feedback?: string,
  ) => Promise<void>;
  readonly recallDecisions: (query: string) => Promise<DecisionRecallResult>;
  readonly peekAgent: (agentId: AgentProfileId) => Promise<AgentPeekData>;
}

const StudioContext = createContext<StudioContextValue | null>(null);

export interface StudioProviderProps {
  readonly children: ReactNode;
  readonly adapterOverride?: StudioDataAdapter;
  readonly apiOverride?: StudioApiClient;
  readonly disableProbe?: boolean;
}

export function StudioProvider({
  children,
  adapterOverride,
  apiOverride,
  disableProbe = false,
}: StudioProviderProps) {
  const [defaultAdapter] = useState<LiveHermesAdapter | null>(() =>
    adapterOverride ? null : new LiveHermesAdapter({ autoConnect: false }),
  );

  useEffect(() => {
    if (!defaultAdapter) return;
    defaultAdapter.start(!disableProbe);
    return () => {
      defaultAdapter.dispose();
    };
  }, [defaultAdapter, disableProbe]);

  const activeAdapter = adapterOverride ?? defaultAdapter!;

  const api = useMemo<StudioApiClient>(() => {
    if (apiOverride) return apiOverride;
    if (activeAdapter instanceof LiveHermesAdapter) return activeAdapter.api;
    return createStudioApiClient(createLiveHttpClient());
  }, [activeAdapter, apiOverride]);

  const snapshot = useSyncExternalStore(
    useCallback((cb) => activeAdapter.subscribe(cb), [activeAdapter]),
    useCallback(() => activeAdapter.getSnapshot(), [activeAdapter]),
  );

  const value = useMemo<StudioContextValue>(
    () => ({
      snapshot,
      api,
      reconnect: () => activeAdapter.reconnect(),
      refresh: () => activeAdapter.refresh(),
      setProjectPath: (path) => activeAdapter.setProjectPath(path),
      selectThread: (threadId) => activeAdapter.selectThread(threadId),
      createThread: (agentId, title) => activeAdapter.createThread(agentId, title),
      deleteThread: (threadId) => activeAdapter.deleteThread(threadId),
      sendMessage: (text) => activeAdapter.sendMessage(text),
      reviewGate: (gateNumber, action, feedback) =>
        activeAdapter.reviewGate(gateNumber, action, feedback),
      recallDecisions: (query) => activeAdapter.recallDecisions(query),
      peekAgent: (agentId) => activeAdapter.peekAgent(agentId),
    }),
    [activeAdapter, api, snapshot],
  );

  return <StudioContext.Provider value={value}>{children}</StudioContext.Provider>;
}

export function useStudio(): StudioContextValue {
  const ctx = useContext(StudioContext);
  if (!ctx) {
    throw new Error("useStudio() must be used inside <StudioProvider>");
  }
  return ctx;
}
