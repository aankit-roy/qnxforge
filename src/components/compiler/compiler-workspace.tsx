"use client";

import Link from "next/link";
import { CheckCircle2, Cpu, ShieldCheck, Terminal } from "lucide-react";
import { useAgentStatus } from "@/components/agent/agent-status-provider";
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
import { ALLOWED_FLAGS } from "@/lib/validation/build-schema";

const FLAG_DESCRIPTIONS: Record<string, string> = {
  "-Wall": "Enable standard compiler warnings",
  "-Wextra": "Enable extra diagnostic warnings",
  "-Werror": "Treat compiler warnings as build errors",
  "-g": "Emit DWARF debug symbols for GDB / Momentics",
  "-O0": "Disable optimization (fastest debug iteration)",
  "-O1": "Basic optimization",
  "-O2": "Recommended release optimization",
  "-O3": "Aggressive optimization",
  "-std=c11": "ISO C11 standard",
  "-std=c17": "ISO C17 standard",
  "-std=c++17": "ISO C++17 standard",
  "-std=c++20": "ISO C++20 standard",
};

export function CompilerWorkspace() {
  const { status } = useAgentStatus();

  return (
    <div className="space-y-7">
      <section className="flex flex-col gap-4 rounded-2xl border border-border-subtle bg-surface p-6 shadow-[var(--shadow-card)] sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-2xl font-bold tracking-tight text-ink sm:text-3xl">
              🛠️ Compiler
            </h1>
            <AgentStatusBadge state={status.state} />
          </div>
          <p className="text-sm text-ink-secondary leading-relaxed">
            Verified QNX SDP 8.0 <code className="font-mono text-ink">qcc</code>{" "}
            target variants and validated compiler options exposed in Build
            Center.
          </p>
        </div>

        <Link
          href="/build-center"
          className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-lg bg-accent px-4 text-sm font-medium text-white hover:bg-accent-hover transition-colors"
        >
          ⚡ Open Build Center
        </Link>
      </section>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2.5">
              <Cpu className="h-4.5 w-4.5 text-accent" />
              <CardTitle>🎯 Verified qcc -V Target Matrix</CardTitle>
            </div>
            <Badge tone="neutral">{status.availableTargets.length} targets</Badge>
          </CardHeader>
          <CardContent>
            {status.availableTargets.length === 0 ? (
              <EmptyState
                icon={Terminal}
                title="Toolchain targets not loaded"
                description="Connect your local Windows QNX agent in QNX Environment to inspect verified qcc -V targets."
                actions={
                  <Link
                    href="/environment"
                    className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-border-subtle px-4 text-sm font-medium text-ink hover:bg-elevated"
                  >
                    🔌 Open QNX Environment
                  </Link>
                }
              />
            ) : (
              <div className="space-y-2.5">
                {status.availableTargets.map((target) => (
                  <div
                    key={target.name}
                    className="flex items-center justify-between gap-3 rounded-xl border border-border-subtle bg-elevated/35 px-4 py-3 text-sm"
                  >
                    <div className="flex items-center gap-2.5">
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-success" />
                      <code className="font-mono text-ink">{target.name}</code>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge tone="neutral">
                        {target.name.includes("aarch64le")
                          ? "aarch64le"
                          : "x86_64"}
                      </Badge>
                      {target.isDefault ? (
                        <Badge tone="accent">⭐ default</Badge>
                      ) : null}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div className="flex items-center gap-2.5">
              <ShieldCheck className="h-4.5 w-4.5 text-accent-secondary" />
              <CardTitle>🛡️ Validated Compiler Flags Allowlist</CardTitle>
            </div>
            <CardDescription>
              Only allowlisted flags can be passed by QNXForge to qcc / q++
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {ALLOWED_FLAGS.map((flag) => (
              <div
                key={flag}
                className="flex items-center justify-between gap-4 rounded-xl border border-border-subtle bg-elevated/35 px-4 py-2.5 text-sm"
              >
                <code className="font-mono font-semibold text-accent">
                  {flag}
                </code>
                <span className="text-right text-ink-secondary">
                  {FLAG_DESCRIPTIONS[flag] ?? "Validated option"}
                </span>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
