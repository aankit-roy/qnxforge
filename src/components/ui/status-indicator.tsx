import { cn } from "@/lib/utils";
import type { AgentConnectionState } from "@/types/agent";

interface StateMeta {
  label: string;
  shortLabel: string;
  description: string;
  dotClass: string;
  pillClass: string;
}

export const AGENT_STATE_META: Record<AgentConnectionState, StateMeta> = {
  connected_qnx: {
    label: "Connected to QNX SDP 8.0",
    shortLabel: "QNX SDP 8.0",
    description: "Local Windows agent connected and qcc compiler verified.",
    dotClass: "bg-success",
    pillClass: "border-success/30 bg-success/10 text-success",
  },
  agent_no_toolchain: {
    label: "Agent Running (Toolchain Unavailable)",
    shortLabel: "Toolchain Missing",
    description:
      "Local agent responded, but QNX SDP 8.0 / qcc was not detected.",
    dotClass: "bg-warning",
    pillClass: "border-warning/30 bg-warning/10 text-warning",
  },
  disconnected: {
    label: "Agent Disconnected",
    shortLabel: "Disconnected",
    description:
      "Local Windows 11 QNX agent is offline or not yet configured (Phase 3).",
    dotClass: "bg-error",
    pillClass: "border-error/30 bg-error/10 text-error",
  },
  demo: {
    label: "Demo / Simulated Mode",
    shortLabel: "Simulated Mode",
    description:
      "Viewing sample telemetry only. No real QNX commands are executed.",
    dotClass: "bg-accent-secondary",
    pillClass:
      "border-accent-secondary/30 bg-accent-secondary/10 text-accent-secondary",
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
        "inline-flex items-center gap-2 rounded-full border px-2.5 py-1 text-[11px] font-medium whitespace-nowrap",
        meta.pillClass,
        className
      )}
    >
      <span
        className={cn("h-2 w-2 shrink-0 rounded-full", meta.dotClass)}
        aria-hidden="true"
      />
      <span>{compact ? meta.shortLabel : meta.label}</span>
    </span>
  );
}
