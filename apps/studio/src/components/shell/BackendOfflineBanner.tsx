import { useState } from "react";
import { Check, Copy, RefreshCw, Terminal } from "lucide-react";

export interface BackendOfflineBannerProps {
  readonly error: string | null;
  readonly reconnecting: boolean;
  readonly onRetry: () => void;
}

const START_COMMAND = "hermes web --no-open";

export function BackendOfflineBanner({
  error,
  reconnecting,
  onRetry,
}: BackendOfflineBannerProps) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(START_COMMAND);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard unavailable in restricted browser context
    }
  };

  return (
    <div
      role="status"
      aria-live="polite"
      className="flex flex-wrap items-center justify-between gap-3 border-b border-apricot/25 bg-obsidian-2/95 px-5 py-2.5 text-xs"
    >
      <div className="flex min-w-0 items-center gap-2.5">
        <span
          aria-hidden="true"
          className="h-2 w-2 shrink-0 rounded-full bg-red-400"
        />
        <span className="font-medium text-ink-primary">
          Local Hermes backend offline
        </span>
        <span className="hidden text-ink-secondary md:inline">
          {error ? `— ${error}` : "— start the local server to connect live agents & tools."}
        </span>
      </div>

      <div className="flex shrink-0 items-center gap-2">
        <div className="inline-flex items-center gap-1.5 rounded-lg border border-hairline bg-obsidian-0 px-2.5 py-1 font-mono text-[11px] text-porcelain">
          <Terminal className="h-3 w-3 text-apricot" aria-hidden="true" />
          <span>{START_COMMAND}</span>
          <button
            type="button"
            onClick={() => void handleCopy()}
            aria-label="Copy start command"
            className="studio-focus ml-1 rounded p-0.5 text-ink-tertiary hover:text-ink-primary"
          >
            {copied ? (
              <Check className="h-3 w-3 text-emerald-400" aria-hidden="true" />
            ) : (
              <Copy className="h-3 w-3" aria-hidden="true" />
            )}
          </button>
        </div>

        <button
          type="button"
          disabled={reconnecting}
          onClick={onRetry}
          className="studio-focus inline-flex h-7 items-center gap-1.5 rounded-lg border border-apricot/40 bg-apricot/15 px-3 text-xs font-medium text-apricot transition-colors hover:bg-apricot/25 disabled:opacity-50"
        >
          <RefreshCw
            className={`h-3 w-3 ${reconnecting ? "animate-spin" : ""}`}
            aria-hidden="true"
          />
          <span>{reconnecting ? "Connecting..." : "Retry"}</span>
        </button>
      </div>
    </div>
  );
}
