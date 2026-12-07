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
  { label: string; tone: BadgeTone; icon: typeof CheckCircle2; spin?: boolean }
> = {
  QUEUED: { label: "Queued", tone: "neutral", icon: Clock },
  RUNNING: { label: "Running", tone: "accent", icon: Loader2, spin: true },
  SUCCESS: { label: "Successful", tone: "success", icon: CheckCircle2 },
  FAILED: { label: "Failed", tone: "error", icon: XCircle },
  CANCELLED: { label: "Cancelled", tone: "warning", icon: Ban },
  TIMED_OUT: { label: "Timed Out", tone: "error", icon: TimerOff },
};

export function BuildStatusBadge({ status }: { status: string }) {
  const meta =
    STATUS_META[status as BuildStatus] ??
    ({
      label: status,
      tone: "neutral",
      icon: Clock,
    } as const);
  const Icon = meta.icon;

  return (
    <Badge tone={meta.tone}>
      <Icon
        className={meta.spin ? "h-3 w-3 animate-spin" : "h-3 w-3"}
        aria-hidden="true"
      />
      <span>{meta.label}</span>
    </Badge>
  );
}
