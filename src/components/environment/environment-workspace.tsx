"use client";

import { useState, type FormEvent } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Cpu,
  FolderSearch,
  RefreshCw,
  ServerCog,
  ShieldCheck,
  Terminal,
  XCircle,
} from "lucide-react";
import { useAgentStatus } from "@/components/agent/agent-status-provider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { AgentStatusBadge } from "@/components/ui/status-indicator";

export function EnvironmentWorkspace() {
  const {
    status,
    isChecking,
    lastCheckMessage,
    checkConnection,
    detectInstallations,
    verifyEnvironment,
  } = useAgentStatus();

  const [customBasePath, setCustomBasePath] = useState(
    status.qnxBasePath ?? "C:\\QNX\\qnx800_2"
  );

  const handleVerifyCustomPath = async (e: FormEvent) => {
    e.preventDefault();
    if (!customBasePath.trim()) {
      return;
    }
    await verifyEnvironment(customBasePath.trim());
  };

  return (
    <div className="space-y-7">
      {/* Header */}
      <section className="flex flex-col gap-5 rounded-2xl border border-border-subtle bg-surface p-6 shadow-[var(--shadow-card)] lg:flex-row lg:items-center lg:justify-between">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-2xl font-bold tracking-tight text-ink sm:text-3xl">
              🔌 QNX Environment
            </h1>
            <AgentStatusBadge state={status.state} />
          </div>
          <p className="text-sm text-ink-secondary leading-relaxed">
            Detect local QNX SDP 8.0 installations, verify{" "}
            <code className="font-mono text-ink">QNX_HOST</code> /{" "}
            <code className="font-mono text-ink">QNX_TARGET</code>, and inspect
            verified <code className="font-mono text-ink">qcc</code> targets.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <Button
            variant="outline"
            size="md"
            disabled={isChecking}
            onClick={() => void detectInstallations()}
          >
            <FolderSearch className="h-4 w-4" />
            Detect QNX Installation
          </Button>
          <Button
            variant="outline"
            size="md"
            disabled={isChecking}
            onClick={() => void verifyEnvironment(status.qnxBasePath ?? undefined)}
          >
            <ShieldCheck className="h-4 w-4" />
            Verify Environment
          </Button>
          <Button
            variant="primary"
            size="md"
            disabled={isChecking}
            onClick={() => void checkConnection()}
          >
            <RefreshCw
              className={
                isChecking ? "h-4 w-4 animate-spin" : "h-4 w-4"
              }
            />
            {isChecking ? "Checking..." : "Reconnect Agent"}
          </Button>
        </div>
      </section>

      {lastCheckMessage || status.errorMessage ? (
        <div
          className={`flex items-start gap-3 rounded-2xl border px-5 py-4 text-sm ${
            status.state === "connected_qnx"
              ? "border-success/35 bg-success/10 text-ink"
              : "border-warning/35 bg-warning/10 text-ink"
          }`}
        >
          {status.state === "connected_qnx" ? (
            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-success" />
          ) : (
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-warning" />
          )}
          <span>{lastCheckMessage ?? status.errorMessage}</span>
        </div>
      ) : null}

      {/* Disconnected Guidance */}
      {!status.agentOnline ? (
        <Card>
          <CardHeader>
            <div className="space-y-1">
              <CardTitle>🚀 Start the Local Windows 11 QNX Agent</CardTitle>
              <CardDescription>
                The browser cannot directly invoke Windows binaries. Run the
                local authenticated agent alongside the Next.js server.
              </CardDescription>
            </div>
            <Badge tone="error">🔴 Agent Offline</Badge>
          </CardHeader>
          <CardContent className="space-y-4 text-sm">
            <p className="text-ink-secondary">
              In a second terminal inside{" "}
              <code className="font-mono text-ink">
                d:\hackthon projects\qnxforge
              </code>
              , start the local agent:
            </p>
            <pre className="overflow-x-auto rounded-xl border border-border-subtle bg-terminal p-4 font-mono text-sm text-slate-100">
              npm run agent:dev
            </pre>
            <p className="text-ink-secondary">
              Once running on{" "}
              <code className="font-mono text-ink">{status.agentUrl}</code>,
              click <strong>Reconnect Agent</strong> above.
            </p>
          </CardContent>
        </Card>
      ) : null}

      {/* Core Environment Metadata */}
      <section className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader>
            <div className="space-y-1">
              <CardTitle>🧭 Toolchain & Environment Variables</CardTitle>
              <CardDescription>
                Verified directly from the local Windows 11 QNX agent
              </CardDescription>
            </div>
            {status.verifiedAt ? (
              <span className="font-mono text-xs text-ink-secondary">
                Verified: {status.verifiedAt}
              </span>
            ) : null}
          </CardHeader>
          <CardContent className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            {[
              { label: "Agent Endpoint", value: status.agentUrl },
              {
                label: "QNX SDP Base Path",
                value: status.qnxBasePath ?? "Not detected",
              },
              {
                label: "QNX_HOST",
                value: status.qnxHost ?? "Unverified",
              },
              {
                label: "QNX_TARGET",
                value: status.qnxTarget ?? "Unverified",
              },
              {
                label: "qcc Executable",
                value: status.qccPath ?? "Unavailable",
              },
              {
                label: "Compiler Version",
                value: status.qccVersion ?? "—",
              },
              {
                label: "GNU Make",
                value: status.makeVersion ?? status.makePath ?? "Unavailable",
              },
              {
                label: "Last Connected",
                value: status.lastConnectedAt ?? "Never",
              },
            ].map((item) => (
              <div
                key={item.label}
                className="rounded-xl border border-border-subtle bg-elevated/35 px-4 py-3"
              >
                <div className="text-xs font-medium text-ink-secondary">
                  {item.label}
                </div>
                <div
                  className="mt-1 truncate font-mono text-sm text-ink"
                  title={item.value}
                >
                  {item.value}
                </div>
              </div>
            ))}
          </CardContent>
        </Card>

        {/* Custom SDP Path Override */}
        <Card>
          <CardHeader>
            <div className="space-y-1">
              <CardTitle>📂 Select SDP Installation</CardTitle>
              <CardDescription>
                Switch between discovered QNX SDP 8.0 folders or verify a custom
                path
              </CardDescription>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            {status.detectedInstallations.length > 0 ? (
              <div className="space-y-2.5">
                <div className="text-xs font-semibold uppercase tracking-wider text-ink-secondary">
                  Detected Installations
                </div>
                {status.detectedInstallations.map((inst) => {
                  const active =
                    inst.path.toLowerCase() ===
                    (status.qnxBasePath ?? "").toLowerCase();
                  return (
                    <button
                      key={inst.path}
                      type="button"
                      disabled={isChecking}
                      onClick={() => {
                        setCustomBasePath(inst.path);
                        void verifyEnvironment(inst.path);
                      }}
                      className={`flex w-full items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-left text-sm transition-colors cursor-pointer ${
                        active
                          ? "border-accent/45 bg-accent/10 text-ink"
                          : "border-border-subtle bg-elevated/35 text-ink-secondary hover:text-ink"
                      }`}
                    >
                      <span className="truncate font-mono text-xs">{inst.path}</span>
                      <Badge tone={inst.hasQcc ? "success" : "warning"}>
                        {inst.hasQcc ? "✅ qcc" : "⚠️ no qcc"}
                      </Badge>
                    </button>
                  );
                })}
              </div>
            ) : null}

            <form onSubmit={handleVerifyCustomPath} className="space-y-3">
              <label className="block space-y-1.5">
                <span className="text-xs font-semibold text-ink">
                  Custom QNX SDP Directory
                </span>
                <input
                  type="text"
                  value={customBasePath}
                  onChange={(e) => setCustomBasePath(e.target.value)}
                  placeholder="C:\QNX\qnx800_2"
                  className="h-10 w-full rounded-lg border border-border-subtle bg-canvas px-3.5 font-mono text-sm text-ink focus:border-accent focus:outline-none"
                />
              </label>
              <Button
                type="submit"
                variant="outline"
                size="md"
                className="w-full"
                disabled={isChecking || !customBasePath.trim()}
              >
                Verify Custom Path
              </Button>
            </form>
          </CardContent>
        </Card>
      </section>

      {/* Verified qcc Targets + Environment Diagnostics */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2.5">
              <Cpu className="h-4.5 w-4.5 text-accent" />
              <CardTitle>🎯 Verified qcc -V Targets</CardTitle>
            </div>
            <Badge tone="neutral" className="tabular-nums">
              {status.availableTargets.length} targets
            </Badge>
          </CardHeader>
          <CardContent>
            {status.availableTargets.length === 0 ? (
              <EmptyState
                icon={Terminal}
                title="No qcc targets verified"
                description="Connect the local agent to execute qcc -V and populate verified compilation targets."
              />
            ) : (
              <ul className="space-y-2.5">
                {status.availableTargets.map((target) => (
                  <li
                    key={target.name}
                    className="flex items-center justify-between rounded-xl border border-border-subtle bg-elevated/35 px-4 py-3 text-sm"
                  >
                    <code className="font-mono text-ink">{target.name}</code>
                    {target.isDefault ? (
                      <Badge tone="accent">⭐ default</Badge>
                    ) : null}
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div className="flex items-center gap-2.5">
              <ServerCog className="h-4.5 w-4.5 text-accent-secondary" />
              <CardTitle>🩺 Environment Diagnostics</CardTitle>
            </div>
          </CardHeader>
          <CardContent>
            {status.checks.length === 0 ? (
              <EmptyState
                icon={ServerCog}
                title="Environment diagnostics unavailable"
                description="Start the local agent and click Reconnect Agent to inspect QNX_HOST, QNX_TARGET, qcc.exe, and make.exe."
              />
            ) : (
              <ul className="space-y-2.5">
                {status.checks.map((check) => (
                  <li
                    key={check.id}
                    className="flex items-start justify-between gap-3 rounded-xl border border-border-subtle bg-elevated/35 px-4 py-3 text-sm"
                  >
                    <div className="flex items-start gap-2.5 min-w-0">
                      {check.status === "pass" ? (
                        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-success" />
                      ) : check.status === "warn" ? (
                        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-warning" />
                      ) : (
                        <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-error" />
                      )}
                      <div className="min-w-0 space-y-0.5">
                        <div className="font-medium text-ink">
                          {check.label}
                        </div>
                        <div className="break-all font-mono text-xs text-ink-secondary">
                          {check.detail}
                        </div>
                      </div>
                    </div>
                    <Badge
                      tone={
                        check.status === "pass"
                          ? "success"
                          : check.status === "warn"
                          ? "warning"
                          : "error"
                      }
                    >
                      {check.status === "pass"
                        ? "✅ pass"
                        : check.status === "warn"
                        ? "⚠️ warn"
                        : "❌ fail"}
                    </Badge>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </section>
    </div>
  );
}
