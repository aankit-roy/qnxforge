import { cn } from "@/lib/utils";
import type { AgentConnectionState } from "@/types/agent";

interface StateMeta {
  emoji: string;
  label: string;
  shortLabel: string;
  description: string;
  dotClass: string;
  pillClass: string;
}

export const AGENT_STATE_META: Record<AgentConnectionState, StateMeta> = {
  connected_qnx: {
    emoji: "🟢",
    label: "Connected to QNX SDP 8.0",
    shortLabel: "QNX SDP 8.0",
    description: "Local Windows agent connected and qcc compiler verified.",
    dotClass: "bg-success",
    pillClass: "border-success/35 bg-success/12 text-success",
  },
  agent_no_toolchain: {
    emoji: "🟡",
    label: "Agent Running (Toolchain Unavailable)",
    shortLabel: "Toolchain Missing",
    description:
      "Local agent responded, but QNX SDP 8.0 / qcc was not detected.",
    dotClass: "bg-warning",
    pillClass: "border-warning/35 bg-warning/12 text-warning",
  },
  disconnected: {
    emoji: "🔴",
    label: "Agent Disconnected",
    shortLabel: "Disconnected",
    description:
      "Local Windows 11 QNX agent is offline. Start it with npm run agent:dev.",
    dotClass: "bg-error",
    pillClass: "border-error/35 bg-error/12 text-error",
  },
  demo: {
    emoji: "🟣",
    label: "Demo / Simulated Mode",
    shortLabel: "Simulated Mode",
    description:
      "Viewing sample telemetry only. No real QNX commands are executed.",
    dotClass: "bg-accent-secondary",
    pillClass:
      "border-accent-secondary/35 bg-accent-secondary/12 text-accent-secondary",
  },
};

export function AgentStatusBadge({
  state,
  compact = false,
  className,
}: {
  state: AgentConnectionState;
  compact?: boolean;
  className?: string;
}) {
  const meta = AGENT_STATE_META[state];

  return (
    <span
      title={meta.description}
      className={cn(
        "inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-semibold whitespace-nowrap",
        meta.pillClass,
        className
      )}
    >
      <span aria-hidden="true" className="text-[11px] leading-none">
        {meta.emoji}
      </span>
      <span>{compact ? meta.shortLabel : meta.label}</span>
    </span>
  );
}
