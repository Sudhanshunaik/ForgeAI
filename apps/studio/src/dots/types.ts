export const AGENT_PROFILE_IDS = [
  "manager",
  "tech_lead",
  "architect",
  "database",
  "backend",
  "frontend",
  "reviewer",
  "security",
  "qa",
  "devops",
  "docs",
  "performance",
  "researcher",
] as const;

export type AgentProfileId = (typeof AGENT_PROFILE_IDS)[number];

export type AgentPresenceState =
  | "idle"
  | "thinking"
  | "working"
  | "awaiting_gate"
  | "passed"
  | "error";

export type DotSize = "xs" | "sm" | "md" | "lg" | "xl";

export type DotSilhouette =
  | "sphere"
  | "squircle"
  | "triangle"
  | "cylinder"
  | "capsule"
  | "cloud"
  | "hexagon"
  | "shield"
  | "star"
  | "rocket"
  | "book"
  | "teardrop"
  | "owl";

export interface AgentDotMeta {
  readonly id: AgentProfileId;
  readonly name: string;
  readonly shortRole: string;
  readonly group: "command" | "specialist";
  readonly agentNumber: number;
  readonly gateOwner: string;
  readonly accentHex: string;
  readonly ringGlow: string;
  readonly avatarFile: string;
  readonly silhouette: DotSilhouette;
  readonly personalityTagline: string;
}
