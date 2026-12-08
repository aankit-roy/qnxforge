"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { RefreshCw, Terminal } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import type {
  BuildDetailWithLogs,
  BuildLogLine,
  BuildRecordSummary,
} from "@/types/build";
import { BuildStatusBadge } from "./build-status-badge";
import { CompilerTerminalViewer } from "./compiler-terminal-viewer";

export function TerminalLogsWorkspace() {
  const [builds, setBuilds] = useState<BuildRecordSummary[]>([]);
  const [selectedBuildId, setSelectedBuildId] = useState<string>("");
  const [selectedBuild, setSelectedBuild] =
    useState<BuildRecordSummary | null>(null);
  const [logs, setLogs] = useState<BuildLogLine[]>([]);

  const loadLogDetail = useCallback(async (buildId: string) => {
    const res = await fetch(`/api/builds/${encodeURIComponent(buildId)}`, {
      cache: "no-store",
    });
    if (res.ok) {
      const data: BuildDetailWithLogs = await res.json();
      setSelectedBuild(data.build);
      setLogs(data.logs);
    }
  }, []);

  const refreshList = useCallback(async () => {
    const res = await fetch("/api/builds?limit=30", { cache: "no-store" });
    if (res.ok) {
      const data = await res.json();
      const list: BuildRecordSummary[] = data.builds ?? [];
      setBuilds(list);
      if (list.length > 0 && !selectedBuildId) {
        setSelectedBuildId(list[0].id);
        void loadLogDetail(list[0].id);
      }
    }
  }, [loadLogDetail, selectedBuildId]);

  useEffect(() => {
    let active = true;
    fetch("/api/builds?limit=30", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active || !data?.builds) return;
        const list: BuildRecordSummary[] = data.builds;
        setBuilds(list);
        if (list.length > 0) {
          setSelectedBuildId(list[0].id);
          void loadLogDetail(list[0].id);
        }
      })
      .catch(() => {
        // Ignore initial load error
      });
    return () => {
      active = false;
    };
  }, [loadLogDetail]);

  return (
    <div className="space-y-7">
      <section className="flex flex-col gap-4 rounded-2xl border border-border-subtle bg-surface p-6 shadow-[var(--shadow-card)] sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1.5">
          <h1 className="text-2xl font-bold tracking-tight text-ink sm:text-3xl">
            🖥️ Terminal / Logs
          </h1>
          <p className="text-sm text-ink-secondary leading-relaxed">
            Inspect persisted timestamped stdout/stderr compiler logs captured
            from the local QNX SDP 8.0 agent.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <Button variant="outline" size="md" onClick={() => void refreshList()}>
            <RefreshCw className="h-4 w-4" />
            Refresh
          </Button>
          <Link
            href="/build-center"
            className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-accent px-4 text-sm font-medium text-white hover:bg-accent-hover transition-colors"
          >
            ⚡ Open Build Center
          </Link>
        </div>
      </section>

      {builds.length === 0 ? (
        <Card>
          <CardContent className="p-6">
            <EmptyState
              icon={Terminal}
              title="No build logs available"
              description="Run a build in Build Center to capture and store real QNX compiler logs."
              actions={
                <Link
                  href="/build-center"
                  className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-accent px-4 text-sm font-medium text-white hover:bg-accent-hover"
                >
                  ⚡ Go to Build Center
                </Link>
              }
            />
          </CardContent>
        </Card>
      ) : (
        <>
          <Card>
            <CardHeader>
              <div className="space-y-1">
                <CardTitle>📜 Select Build Log</CardTitle>
                <CardDescription>
                  Stored on disk under <code className="font-mono">.qnxforge/logs/</code>
                </CardDescription>
              </div>
              {selectedBuild ? (
                <BuildStatusBadge status={selectedBuild.status} />
              ) : null}
            </CardHeader>
            <CardContent className="flex flex-col gap-3 sm:flex-row sm:items-center">
              <select
                aria-label="Select build log"
                value={selectedBuildId}
                onChange={(e) => {
                  const id = e.target.value;
                  setSelectedBuildId(id);
                  void loadLogDetail(id);
                }}
                className="h-10 flex-1 rounded-lg border border-border-subtle bg-canvas px-3.5 font-mono text-sm text-ink focus:border-accent focus:outline-none"
              >
                {builds.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.projectName} · {b.status} · exit {b.exitCode ?? "—"} ·{" "}
                    {b.startedAt}
                  </option>
                ))}
              </select>
              {selectedBuild?.commandSummary ? (
                <code className="rounded-lg border border-border-subtle bg-elevated/40 px-3.5 py-2.5 font-mono text-xs text-ink-secondary">
                  {selectedBuild.commandSummary}
                </code>
              ) : null}
            </CardContent>
          </Card>

          <CompilerTerminalViewer
            buildId={selectedBuildId || null}
            logs={logs}
            isRunning={
              selectedBuild?.status === "RUNNING" ||
              selectedBuild?.status === "QUEUED"
            }
          />
        </>
      )}
    </div>
  );
}
