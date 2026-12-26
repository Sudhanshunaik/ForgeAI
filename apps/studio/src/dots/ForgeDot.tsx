import { useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import { AlertTriangle, Check, Clock } from "lucide-react";
import { DotFallbackSvg } from "./DotFallbackSvg";
import { AGENT_DOT_REGISTRY, resolveDotAssetUrl } from "./registry";
import type { AgentPresenceState, AgentProfileId, DotSize } from "./types";

const SIZE_PX: Record<DotSize, number> = {
  xs: 24,
  sm: 32,
  md: 42,
  lg: 60,
  xl: 92,
};

const STATE_LABEL: Record<AgentPresenceState, string> = {
  idle: "Idle",
  thinking: "Thinking",
  working: "Working",
  awaiting_gate: "Awaiting Gate Review",
  passed: "Passed",
  error: "Needs Attention",
};

export interface ForgeDotProps {
  readonly agentId: AgentProfileId;
  readonly state?: AgentPresenceState;
  readonly size?: DotSize;
  readonly showBadge?: boolean;
  readonly className?: string;
}

export function ForgeDot({
  agentId,
  state = "idle",
  size = "md",
  showBadge = true,
  className = "",
}: ForgeDotProps) {
  const reducedMotion = useReducedMotion();
  const [imgFailed, setImgFailed] = useState(false);

  const meta = AGENT_DOT_REGISTRY[agentId];
  const px = SIZE_PX[size];
  const innerPx = Math.round(px * 0.9);
  const badgePx = Math.max(12, Math.round(px * 0.3));
  const iconPx = Math.max(8, Math.round(badgePx * 0.62));

  const ringColor =
    state === "awaiting_gate"
      ? "rgba(239, 154, 99, 0.72)"
      : state === "error"
        ? "rgba(248, 113, 113, 0.75)"
        : state === "working" || state === "thinking"
          ? "rgba(255, 245, 236, 0.24)"
          : "rgba(255, 245, 236, 0.1)";

  const avatarMotion = reducedMotion
    ? undefined
    : state === "working"
      ? { y: [0, -2, 0] }
      : state === "thinking"
        ? { scale: [1, 1.035, 1] }
        : state === "error"
          ? { x: [0, -2, 2, -1, 0] }
          : undefined;

  const avatarTransition =
    state === "working"
      ? { duration: 1.9, repeat: Infinity, ease: "easeInOut" as const }
      : state === "thinking"
        ? { duration: 2.4, repeat: Infinity, ease: "easeInOut" as const }
        : state === "error"
          ? { duration: 0.45, ease: "easeOut" as const }
          : undefined;

  return (
    <span
      role="img"
      aria-label={`${meta.name} — ${STATE_LABEL[state]}`}
      data-agent-id={agentId}
      data-agent-state={state}
      style={{ width: px, height: px }}
      className={`relative inline-flex shrink-0 items-center justify-center rounded-full ${
        state === "idle" ? "opacity-85" : "opacity-100"
      } ${className}`}
    >
      {/* Subtle breath halo strictly on active gate hold */}
      {!reducedMotion && state === "awaiting_gate" && (
        <motion.span
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 rounded-full"
          style={{ border: "1px solid rgba(239, 154, 99, 0.5)" }}
          animate={{ scale: [1, 1.15, 1], opacity: [0.55, 0, 0.55] }}
          transition={{ duration: 2.3, repeat: Infinity, ease: "easeOut" }}
        />
      )}

      {/* Warm ceramic-matte circular well */}
      <span
        aria-hidden="true"
        className="relative flex h-full w-full items-center justify-center overflow-visible rounded-full bg-[#19171b]"
        style={{ border: `1px solid ${ringColor}` }}
      >
        <motion.span
          animate={avatarMotion}
          transition={avatarTransition}
          className="flex items-center justify-center"
        >
          {imgFailed ? (
            <DotFallbackSvg
              silhouette={meta.silhouette}
              accentHex={meta.accentHex}
              size={innerPx}
            />
          ) : (
            <img
              src={resolveDotAssetUrl(agentId)}
              alt=""
              width={innerPx}
              height={innerPx}
              loading="eager"
              decoding="async"
              draggable={false}
              onError={() => setImgFailed(true)}
              className="pointer-events-none select-none object-contain"
              style={{ width: innerPx, height: innerPx }}
            />
          )}
        </motion.span>
      </span>

      {/* Tiny warm apricot gate dot for small dock avatars */}
      {showBadge && size === "sm" && state === "awaiting_gate" && (
        <span
          aria-hidden="true"
          className="absolute -top-0.5 -right-0.5 h-2.5 w-2.5 rounded-full border-2 border-[#19171b] bg-apricot"
        />
      )}

      {/* Semantic micro-badge for medium/large avatars */}
      {showBadge && size !== "xs" && size !== "sm" && state === "passed" && (
        <span
          aria-hidden="true"
          style={{ width: badgePx, height: badgePx }}
          className="absolute -right-0.5 -bottom-0.5 flex items-center justify-center rounded-full border border-[#0c0b0d] bg-emerald-400 text-[#051b11]"
        >
          <Check size={iconPx} strokeWidth={3} />
        </span>
      )}

      {showBadge && size !== "xs" && size !== "sm" && state === "awaiting_gate" && (
        <span
          aria-hidden="true"
          style={{ width: badgePx, height: badgePx }}
          className="absolute -right-0.5 -bottom-0.5 flex items-center justify-center rounded-full border border-[#0c0b0d] bg-apricot text-[#1e1008]"
        >
          <Clock size={iconPx} strokeWidth={2.75} />
        </span>
      )}

      {showBadge && size !== "xs" && size !== "sm" && state === "error" && (
        <span
          aria-hidden="true"
          style={{ width: badgePx, height: badgePx }}
          className="absolute -right-0.5 -bottom-0.5 flex items-center justify-center rounded-full border border-[#0c0b0d] bg-red-400 text-[#1d0505]"
        >
          <AlertTriangle size={iconPx} strokeWidth={2.75} />
        </span>
      )}
    </span>
  );
}
