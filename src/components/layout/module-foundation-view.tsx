"use client";

import Link from "next/link";
import { ArrowLeft, Layers, ServerCog } from "lucide-react";
import { useAgentStatus } from "@/components/agent/agent-status-provider";
import { NavIcon } from "@/components/layout/nav-icon";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { AgentStatusBadge } from "@/components/ui/status-indicator";
import type { NavIconName } from "@/types/navigation";

interface ModuleFoundationViewProps {
  title: string;
  description: string;
  icon: NavIconName;
  targetPhase: number;
  capabilities: string[];
}

export function ModuleFoundationView({
  title,
  description,
  icon,
  targetPhase,
  capabilities,
}: ModuleFoundationViewProps) {
  const { status } = useAgentStatus();

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 rounded-xl border border-border-subtle bg-surface p-5 shadow-[var(--shadow-card)] sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-accent/25 bg-accent/12 text-accent">
            <NavIcon name={icon} className="h-5 w-5" aria-hidden="true" />
          </div>
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-lg font-semibold tracking-tight text-ink">
                {title}
              </h1>
              <Badge tone="accent">Scheduled: Phase {targetPhase}</Badge>
            </div>
            <p className="text-xs text-ink-secondary">{description}</p>
          </div>
        </div>
        <div className="shrink-0">
          <AgentStatusBadge state={status.state} />
        </div>
      </div>

      <Card>
        <CardHeader>
          <div className="space-y-0.5">
            <CardTitle>{title} Workspace</CardTitle>
            <CardDescription>
              Phase 1 navigation foundation — awaiting Phase {targetPhase}{" "}
              backend and toolchain integration
            </CardDescription>
          </div>
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-accent hover:underline"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            Back to Overview
          </Link>
        </CardHeader>
        <CardContent className="space-y-5">
          <EmptyState
            icon={Layers}
            title={`${title} is scoped for Phase ${targetPhase}`}
            description="No simulated data or placeholder records are displayed here. Once the earlier phases are complete, this module will connect directly to SQLite and the local Windows 11 QNX SDP 8.0 agent."
            actions={
              <Link
                href="/environment"
                className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-border-subtle bg-surface px-3 text-xs font-medium text-ink hover:bg-elevated transition-colors"
              >
                <ServerCog className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
                View QNX Environment Status
              </Link>
            }
          />

          <div className="space-y-2">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-ink-secondary">
              Planned Capabilities
            </h2>
            <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {capabilities.map((item) => (
                <li
                  key={item}
                  className="rounded-lg border border-border-subtle bg-elevated/40 px-3.5 py-2.5 text-xs text-ink"
                >
                  {item}
                </li>
              ))}
            </ul>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
