import { cn } from "@/lib/utils";

export function QnxForgeLogo({
  collapsed = false,
  className,
}: {
  collapsed?: boolean;
  className?: string;
}) {
  return (
    <div className={cn("flex items-center gap-2.5 min-w-0", className)}>
      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-accent/30 bg-accent/15 text-accent">
        <svg
          width="18"
          height="18"
          viewBox="0 0 24 24"
          fill="none"
          aria-hidden="true"
        >
          <path
            d="M12 3L20 7.5V16.5L12 21L4 16.5V7.5L12 3Z"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinejoin="round"
          />
          <path
            d="M12 8V16M8.5 10L15.5 14M15.5 10L8.5 14"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
          />
        </svg>
      </div>
      {!collapsed ? (
        <div className="flex flex-col min-w-0">
          <div className="flex items-center gap-1.5">
            <span className="truncate text-sm font-semibold tracking-tight text-ink">
              QNXForge
            </span>
            <span className="rounded bg-elevated px-1.5 py-0.5 font-mono text-[10px] font-medium text-ink-secondary border border-border-subtle">
              SDP 8.0
            </span>
          </div>
          <span className="truncate text-[11px] text-ink-secondary">
            Host Toolchain Studio
          </span>
        </div>
      ) : null}
    </div>
  );
}
