import type { HTMLAttributes } from "react";
import { cn } from "@/lib/utils";

export type BadgeTone =
  | "neutral"
  | "accent"
  | "secondary"
  | "success"
  | "warning"
  | "error";

const TONE_CLASSES: Record<BadgeTone, string> = {
  neutral:
    "bg-elevated text-ink-secondary border-border-subtle",
  accent:
    "bg-accent/14 text-accent border-accent/25",
  secondary:
    "bg-accent-secondary/14 text-accent-secondary border-accent-secondary/25",
  success:
    "bg-success/14 text-success border-success/25",
  warning:
    "bg-warning/14 text-warning border-warning/25",
  error:
    "bg-error/14 text-error border-error/25",
};

export interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  tone?: BadgeTone;
}

export function Badge({
  className,
  tone = "neutral",
  ...props
}: BadgeProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-md border px-2.5 py-0.5 text-xs font-medium leading-5 whitespace-nowrap",
        TONE_CLASSES[tone],
        className
      )}
      {...props}
    />
  );
}
