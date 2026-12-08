import {
  Ban,
  CheckCircle2,
  Clock,
  Loader2,
  TimerOff,
  XCircle,
} from "lucide-react";
import { Badge, type BadgeTone } from "@/components/ui/badge";
import type { BuildStatus } from "@/types/build";

const STATUS_META: Record<
  BuildStatus,
  {
    label: string;
    emoji: string;
    tone: BadgeTone;
    icon: typeof CheckCircle2;
    spin?: boolean;
  }
> = {
  QUEUED: { label: "Queued", emoji: "⏳", tone: "neutral", icon: Clock },
  RUNNING: {
    label: "Running",
    emoji: "⚡",
    tone: "accent",
    icon: Loader2,
    spin: true,
  },
  SUCCESS: { label: "Successful", emoji: "✅", tone: "success", icon: CheckCircle2 },
  FAILED: { label: "Failed", emoji: "❌", tone: "error", icon: XCircle },
  CANCELLED: { label: "Cancelled", emoji: "⏹️", tone: "warning", icon: Ban },
  TIMED_OUT: { label: "Timed Out", emoji: "⏱️", tone: "error", icon: TimerOff },
};

export function BuildStatusBadge({ status }: { status: string }) {
  const meta =
    STATUS_META[status as BuildStatus] ??
    ({
      label: status,
      emoji: "•",
      tone: "neutral",
      icon: Clock,
    } as const);
  const Icon = meta.icon;

  return (
    <Badge tone={meta.tone}>
      <Icon
        className={meta.spin ? "h-3.5 w-3.5 animate-spin" : "h-3.5 w-3.5"}
        aria-hidden="true"
      />
      <span>{meta.emoji} {meta.label}</span>
    </Badge>
  );
}
