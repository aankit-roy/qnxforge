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
    <div className="space-y-6">
      <section className="flex flex-col gap-3 rounded-xl border border-border-subtle bg-surface p-5 shadow-[var(--shadow-card)] sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-ink">
            Settings
          </h1>
          <p className="text-xs text-ink-secondary">
            Configure the local Windows 11 QNX agent connection, default SDP
            path, and UI preferences.
          </p>
        </div>
        <AgentStatusBadge state={status.state} />
      </section>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <ServerCog className="h-4 w-4 text-accent" />
              <CardTitle>Local Agent Connection</CardTitle>
            </div>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSaveAndConnect} className="space-y-4">
              <label className="block space-y-1">
                <span className="text-[11px] font-medium text-ink">
                  Agent Endpoint URL
                </span>
                <input
                  type="url"
                  required
                  value={agentUrl}
                  onChange={(e) => setAgentUrl(e.target.value)}
                  className="h-9 w-full rounded-lg border border-border-subtle bg-canvas px-3 font-mono text-xs text-ink focus:border-accent focus:outline-none"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-[11px] font-medium text-ink">
                  Default QNX SDP 8.0 Base Directory
                </span>
                <input
                  type="text"
                  value={qnxBasePath}
                  onChange={(e) => setQnxBasePath(e.target.value)}
                  className="h-9 w-full rounded-lg border border-border-subtle bg-canvas px-3 font-mono text-xs text-ink focus:border-accent focus:outline-none"
                />
              </label>

              <div className="flex items-center justify-between rounded-lg border border-border-subtle bg-elevated/35 px-3.5 py-2.5 text-xs">
                <span className="flex items-center gap-2 text-ink">
                  <KeyRound className="h-3.5 w-3.5 text-accent" />
                  Server-Side Bearer Token
                </span>
                <Badge tone={status.hasServerToken ? "success" : "error"}>
                  {status.hasServerToken
                    ? "Configured in .env (Hidden from browser)"
                    : "Missing in .env"}
                </Badge>
              </div>

              {lastCheckMessage ? (
                <p className="rounded-lg border border-border-subtle bg-elevated/40 px-3 py-2 text-xs text-ink">
                  {lastCheckMessage}
                </p>
              ) : null}

              <Button type="submit" variant="primary" disabled={isChecking}>
                {isChecking ? "Connecting..." : "Save & Connect Agent"}
              </Button>
            </form>
          </CardContent>
        </Card>

        <div className="space-y-6">
          <Card>
            <CardHeader>
              <div className="space-y-0.5">
                <CardTitle>Appearance & Theme</CardTitle>
                <CardDescription>
                  Persisted locally in your browser
                </CardDescription>
              </div>
            </CardHeader>
            <CardContent className="flex items-center justify-between text-xs">
              <span className="text-ink-secondary">Color Theme</span>
              <ThemeSwitcher />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <div className="flex items-center gap-2">
                <Database className="h-4 w-4 text-accent-secondary" />
                <CardTitle>Database & Security Status</CardTitle>
              </div>
            </CardHeader>
            <CardContent className="space-y-3 text-xs">
              <div className="flex items-center justify-between rounded-lg border border-border-subtle bg-elevated/35 px-3.5 py-2.5">
                <span className="flex items-center gap-2 text-ink">
                  <Shield className="h-3.5 w-3.5 text-success" />
                  Agent Loopback Binding
                </span>
                <span className="font-mono text-ink-secondary">127.0.0.1</span>
              </div>

              <div className="flex items-center justify-between gap-3">
                <Button variant="outline" size="sm" onClick={handleCheckHealth}>
                  Test SQLite Health
                </Button>
                {dbHealth ? (
                  <span className="flex items-center gap-1.5 font-mono text-[11px] text-ink">
                    <CheckCircle2 className="h-3.5 w-3.5 text-success" />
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
