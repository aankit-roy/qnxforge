"use client";

import Link from "next/link";
import {
  AlertCircle,
  CheckCircle2,
  PanelRightClose,
  RefreshCw,
  ShieldAlert,
  TerminalSquare,
} from "lucide-react";
import { useAgentStatus } from "@/components/agent/agent-status-provider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { AgentStatusBadge } from "@/components/ui/status-indicator";

export function ContextInspector({ onClose }: { onClose: () => void }) {
  const { status, isChecking, lastCheckMessage, checkConnection } =
    useAgentStatus();

  const checklist = [
    {
      label: "Local Windows Agent",
      ok: status.state === "connected_qnx" || status.state === "agent_no_toolchain",
      detail:
        status.state === "disconnected"
          ? `Offline (${status.agentUrl})`
          : "Reachable",
    },
    {
      label: "QNX_HOST / QNX_TARGET",
      ok: status.environmentConfigured,
      detail: status.environmentConfigured ? "Verified" : "Not verified",
    },
    {
      label: "qcc Compiler",
      ok: status.qccAvailable,
      detail: status.qccAvailable
        ? status.qccVersion ?? "Available"
        : "Unavailable",
    },
  ];

  return (
    <aside
      aria-label="Toolchain and diagnostics context panel"
      className="flex h-full w-full flex-col border-l border-border-subtle bg-sidebar"
    >
      <div className="flex h-14 items-center justify-between border-b border-border-subtle px-4">
        <div className="flex items-center gap-2">
          <TerminalSquare className="h-4 w-4 text-accent" aria-hidden="true" />
          <span className="text-xs font-semibold tracking-tight text-ink">
            Environment Inspector
          </span>
        </div>
        <Button
          variant="ghost"
          size="icon"
          onClick={onClose}
          title="Hide inspector panel"
          aria-label="Hide inspector panel"
        >
          <PanelRightClose className="h-4 w-4" />
        </Button>
      </div>

      <div className="flex-1 space-y-5 overflow-y-auto p-4 text-xs">
        <section className="space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-ink-secondary">
              Agent State
            </span>
            <Badge tone={status.agentOnline ? "success" : "neutral"}>
              {status.agentOnline ? "Agent Online" : "Offline"}
            </Badge>
          </div>
          <div className="rounded-lg border border-border-subtle bg-surface p-3 space-y-2.5">
            <AgentStatusBadge state={status.state} />
            <p className="text-[11px] leading-relaxed text-ink-secondary">
              {status.state === "connected_qnx"
                ? `Verified ${status.qnxBasePath ?? "QNX SDP 8.0"} (${status.availableTargets.length} qcc targets).`
                : "QNXForge never simulates compilation as real builds. Run the local Windows agent to probe QNX SDP 8.0."}
            </p>
            <div className="flex items-center gap-2 pt-1">
              <Button
                variant="outline"
                size="sm"
                onClick={checkConnection}
                disabled={isChecking}
                className="w-full"
              >
                <RefreshCw
                  className={isChecking ? "h-3.5 w-3.5 animate-spin" : "h-3.5 w-3.5"}
                  aria-hidden="true"
                />
                {isChecking ? "Checking..." : "Probe Local Agent"}
              </Button>
            </div>
            {lastCheckMessage ? (
              <div className="flex items-start gap-2 rounded-md border border-warning/30 bg-warning/10 p-2 text-[11px] text-ink">
                <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-warning" />
                <span>{lastCheckMessage}</span>
              </div>
            ) : null}
          </div>
        </section>

        <section className="space-y-2.5">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-ink-secondary">
            Readiness Checklist
          </span>
          <div className="divide-y divide-border-subtle rounded-lg border border-border-subtle bg-surface">
            {checklist.map((item) => (
              <div
                key={item.label}
                className="flex items-center justify-between gap-3 px-3 py-2.5"
              >
                <div className="flex items-center gap-2 min-w-0">
                  {item.ok ? (
                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-success" />
                  ) : (
                    <ShieldAlert className="h-3.5 w-3.5 shrink-0 text-ink-muted" />
                  )}
                  <span className="truncate font-medium text-ink">
                    {item.label}
                  </span>
                </div>
                <span className="shrink-0 font-mono text-[11px] text-ink-secondary">
                  {item.detail}
                </span>
              </div>
            ))}
          </div>
        </section>

        <section className="space-y-2.5">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-ink-secondary">
            Diagnostics Preview
          </span>
          <div className="rounded-lg border border-dashed border-border-strong/70 bg-elevated/30 p-3 text-[11px] text-ink-secondary space-y-1.5">
            <p className="font-medium text-ink">No active build diagnostics</p>
            <p className="leading-relaxed">
              Compiler errors, warnings, and source line mappings appear here
              after a real <code className="font-mono text-ink">qcc</code> build
              is executed.
            </p>
            <Link
              href="/environment"
              className="inline-flex items-center font-medium text-accent hover:underline pt-1"
            >
              Open QNX Environment →
            </Link>
          </div>
        </section>
      </div>
    </aside>
  );
}
