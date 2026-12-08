"use client";

import { useState, type FormEvent } from "react";
import { CheckCircle2, Database, KeyRound, ServerCog, Shield } from "lucide-react";
import { useAgentStatus } from "@/components/agent/agent-status-provider";
import { ThemeSwitcher } from "@/components/theme/theme-switcher";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { AgentStatusBadge } from "@/components/ui/status-indicator";

export function SettingsWorkspace() {
  const { status, isChecking, lastCheckMessage, connectAgent } =
    useAgentStatus();

  const [agentUrl, setAgentUrl] = useState(status.agentUrl);
  const [qnxBasePath, setQnxBasePath] = useState(
    status.qnxBasePath ?? "C:\\QNX\\qnx800_2"
  );
  const [dbHealth, setDbHealth] = useState<string | null>(null);

  const handleSaveAndConnect = async (e: FormEvent) => {
    e.preventDefault();
    await connectAgent({
      agentUrl: agentUrl.trim(),
      qnxBasePath: qnxBasePath.trim() || undefined,
    });
  };

  const handleCheckHealth = async () => {
    try {
      const res = await fetch("/api/health", { cache: "no-store" });
      const data = await res.json();
      setDbHealth(
        res.ok
          ? `OK — SQLite ${data.database} (${data.timestamp})`
          : data.error ?? "Database check failed"
      );
    } catch {
      setDbHealth("Unable to reach /api/health");
    }
  };

  return (
    <div className="space-y-7">
      <section className="flex flex-col gap-4 rounded-2xl border border-border-subtle bg-surface p-6 shadow-[var(--shadow-card)] sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1.5">
          <h1 className="text-2xl font-bold tracking-tight text-ink sm:text-3xl">
            🔧 Settings
          </h1>
          <p className="text-sm text-ink-secondary leading-relaxed">
            Configure the local Windows 11 QNX agent connection, default SDP
            path, and UI preferences.
          </p>
        </div>
        <AgentStatusBadge state={status.state} />
      </section>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2.5">
              <ServerCog className="h-4.5 w-4.5 text-accent" />
              <CardTitle>🔌 Local Agent Connection</CardTitle>
            </div>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSaveAndConnect} className="space-y-4">
              <label className="block space-y-1.5">
                <span className="text-xs font-semibold text-ink">
                  Agent Endpoint URL
                </span>
                <input
                  type="url"
                  required
                  value={agentUrl}
                  onChange={(e) => setAgentUrl(e.target.value)}
                  className="h-10 w-full rounded-lg border border-border-subtle bg-canvas px-3.5 font-mono text-sm text-ink focus:border-accent focus:outline-none"
                />
              </label>

              <label className="block space-y-1.5">
                <span className="text-xs font-semibold text-ink">
                  Default QNX SDP 8.0 Base Directory
                </span>
                <input
                  type="text"
                  value={qnxBasePath}
                  onChange={(e) => setQnxBasePath(e.target.value)}
                  className="h-10 w-full rounded-lg border border-border-subtle bg-canvas px-3.5 font-mono text-sm text-ink focus:border-accent focus:outline-none"
                />
              </label>

              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border-subtle bg-elevated/35 px-4 py-3 text-sm">
                <span className="flex items-center gap-2 text-ink">
                  <KeyRound className="h-4 w-4 text-accent" />
                  Server-Side Bearer Token
                </span>
                <Badge tone={status.hasServerToken ? "success" : "error"}>
                  {status.hasServerToken
                    ? "🔐 Configured in .env (Hidden from browser)"
                    : "❌ Missing in .env"}
                </Badge>
              </div>

              {lastCheckMessage ? (
                <p className="rounded-xl border border-border-subtle bg-elevated/40 px-4 py-3 text-sm text-ink">
                  {lastCheckMessage}
                </p>
              ) : null}

              <Button type="submit" variant="primary" size="md" disabled={isChecking}>
                {isChecking ? "Connecting..." : "Save & Connect Agent"}
              </Button>
            </form>
          </CardContent>
        </Card>

        <div className="space-y-6">
          <Card>
            <CardHeader>
              <div className="space-y-1">
                <CardTitle>🎨 Appearance & Theme</CardTitle>
                <CardDescription>
                  Persisted locally in your browser
                </CardDescription>
              </div>
            </CardHeader>
            <CardContent className="flex flex-wrap items-center justify-between gap-3 text-sm">
              <span className="text-ink-secondary">Color Theme</span>
              <ThemeSwitcher />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <div className="flex items-center gap-2.5">
                <Database className="h-4.5 w-4.5 text-accent-secondary" />
                <CardTitle>🛡️ Database & Security Status</CardTitle>
              </div>
            </CardHeader>
            <CardContent className="space-y-4 text-sm">
              <div className="flex items-center justify-between rounded-xl border border-border-subtle bg-elevated/35 px-4 py-3">
                <span className="flex items-center gap-2 text-ink">
                  <Shield className="h-4 w-4 text-success" />
                  Agent Loopback Binding
                </span>
                <span className="font-mono text-xs text-ink-secondary">127.0.0.1</span>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3">
                <Button variant="outline" size="md" onClick={handleCheckHealth}>
                  Test SQLite Health
                </Button>
                {dbHealth ? (
                  <span className="flex items-center gap-2 font-mono text-xs text-ink">
                    <CheckCircle2 className="h-4 w-4 text-success" />
                    {dbHealth}
                  </span>
                ) : null}
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
