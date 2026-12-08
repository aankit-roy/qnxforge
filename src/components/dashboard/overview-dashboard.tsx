"use client";

import { startTransition, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  Activity,
  AlertTriangle,
  ArrowUpRight,
  BarChart3,
  CheckCircle2,
  Cpu,
  FolderGit2,
  FolderPlus,
  Hammer,
  Play,
  RefreshCw,
  ServerCog,
  Stethoscope,
  Terminal,
  XCircle,
} from "lucide-react";
import { useAgentStatus } from "@/components/agent/agent-status-provider";
import {
  BuildAnalyticsChart,
  type AnalyticsDayPoint,
} from "@/components/analytics/build-analytics-chart";
import { BuildStatusBadge } from "@/components/builds/build-status-badge";
import { ProjectFormModal } from "@/components/projects/project-form-modal";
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
import type { ProjectSummary } from "@/types/project";

interface OverviewBuildItem {
  id: string;
  projectId: string;
  projectName: string;
  status: string;
  buildProfile: string;
  durationMs: number | null;
  exitCode: number | null;
  startedAt: string;
}

interface OverviewData {
  stats: {
    totalProjects: number;
    totalBuilds: number;
    successfulBuilds: number;
    failedBuilds: number;
  };
  analyticsSeries: AnalyticsDayPoint[];
  recentProjects: ProjectSummary[];
  recentBuilds: OverviewBuildItem[];
}

const INITIAL_OVERVIEW: OverviewData = {
  stats: {
    totalProjects: 0,
    totalBuilds: 0,
    successfulBuilds: 0,
    failedBuilds: 0,
  },
  analyticsSeries: [],
  recentProjects: [],
  recentBuilds: [],
};

function formatLocalDate(date: Date) {
  return new Intl.DateTimeFormat(undefined, {
    weekday: "short",
    year: "numeric",
    month: "short",
    day: "numeric",
  }).format(date);
}

export function OverviewDashboard() {
  const { status, isChecking, lastCheckMessage, checkConnection } =
    useAgentStatus();
  const [formattedDate, setFormattedDate] = useState<string>("—");
  const [overview, setOverview] = useState<OverviewData>(INITIAL_OVERVIEW);
  const [newProjectOpen, setNewProjectOpen] = useState(false);

  const loadOverview = useCallback(async () => {
    try {
      const res = await fetch("/api/overview", { cache: "no-store" });
      if (res.ok) {
        const data: OverviewData = await res.json();
        setOverview(data);
      }
    } catch {
      // Keep baseline empty counts if backend is unreachable
    }
  }, []);

  // Defer wall-clock formatting until after mount for Next.js 16 cacheComponents compatibility
  useEffect(() => {
    let active = true;
    startTransition(() => {
      setFormattedDate(formatLocalDate(new Date()));
    });
    fetch("/api/overview", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: OverviewData | null) => {
        if (active && data) {
          setOverview(data);
        }
      })
      .catch(() => {
        // Keep baseline empty counts if backend is unreachable
      });
    return () => {
      active = false;
    };
  }, []);

  const stats = [
    {
      label: "Total Projects",
      emoji: "📁",
      value: String(overview.stats.totalProjects),
      subtext:
        overview.stats.totalProjects === 0
          ? "No QNX directories registered"
          : "Registered in SQLite workspace",
      icon: FolderGit2,
      tone: "text-accent bg-accent/12 border-accent/25",
    },
    {
      label: "Total Builds",
      emoji: "⚡",
      value: String(overview.stats.totalBuilds),
      subtext:
        overview.stats.totalBuilds === 0
          ? "No build executions recorded"
          : "Persisted build executions",
      icon: Hammer,
      tone: "text-accent-secondary bg-accent-secondary/12 border-accent-secondary/25",
    },
    {
      label: "Successful Builds",
      emoji: "✅",
      value: String(overview.stats.successfulBuilds),
      subtext:
        overview.stats.totalBuilds === 0
          ? "Awaiting first verified build"
          : "Verified exit code 0",
      icon: CheckCircle2,
      tone: "text-success bg-success/12 border-success/25",
    },
    {
      label: "Failed Builds",
      emoji: "❌",
      value: String(overview.stats.failedBuilds),
      subtext:
        overview.stats.failedBuilds === 0
          ? "No build failures recorded"
          : "Inspect in Diagnostics",
      icon: XCircle,
      tone: "text-error bg-error/12 border-error/25",
    },
  ];

  const environmentFields = [
    {
      label: "Agent Status",
      value:
        status.state === "connected_qnx"
          ? "🟢 Connected"
          : status.state === "agent_no_toolchain"
          ? "🟡 Connected (No Toolchain)"
          : status.state === "demo"
          ? "🟣 Demo Mode"
          : "🔴 Disconnected",
      mono: false,
    },
    {
      label: "QNX SDP Version",
      value: status.sdpVersion ?? "Not detected (Agent offline)",
      mono: true,
    },
    {
      label: "Compiler (qcc)",
      value: status.qccAvailable
        ? `${status.qccVersion ?? "Available"}`
        : "Unavailable",
      mono: true,
    },
    {
      label: "Environment Variables",
      value: status.environmentConfigured
        ? "QNX_HOST & QNX_TARGET verified"
        : "Unverified",
      mono: false,
    },
    {
      label: "SDP Installation Path",
      value: status.qnxBasePath ?? "—",
      mono: true,
    },
    {
      label: "Last Successful Connection",
      value: status.lastConnectedAt ?? "Never",
      mono: true,
    },
  ];

  return (
    <div className="space-y-7">
      {/* Dashboard Hero Header */}
      <section className="flex flex-col gap-5 rounded-2xl border border-border-subtle bg-surface p-6 sm:p-7 shadow-[var(--shadow-card)] lg:flex-row lg:items-center lg:justify-between">
        <div className="space-y-2 min-w-0">
          <div className="flex flex-wrap items-center gap-2.5">
            <Badge tone="accent">🛠️ QNX SDP 8.0 Workspace</Badge>
            <span
              className="text-xs font-medium text-ink-secondary"
              suppressHydrationWarning
            >
              📅 {formattedDate}
            </span>
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-ink sm:text-3xl">
            🧭 Welcome to QNXForge
          </h1>
          <p className="text-sm text-ink-secondary">
            Workspace:{" "}
            <span className="font-semibold text-ink">
              Local Windows 11 Host
            </span>{" "}
            — Build. Analyze. Debug. Simplify QNX Development.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <AgentStatusBadge state={status.state} />
          <Button
            variant="outline"
            size="md"
            onClick={() => setNewProjectOpen(true)}
          >
            <FolderPlus className="h-4 w-4" aria-hidden="true" />
            New Project
          </Button>
          <Link
            href="/build-center"
            className="inline-flex h-10 items-center gap-2 rounded-lg bg-accent px-4 text-sm font-medium text-white shadow-xs hover:bg-accent-hover transition-colors"
          >
            <Play className="h-4 w-4" aria-hidden="true" />
            Quick Build
          </Link>
        </div>
      </section>

      {/* Overview Statistics */}
      <section
        aria-label="Workspace statistics"
        className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-4"
      >
        {stats.map((stat) => {
          const Icon = stat.icon;
          return (
            <Card key={stat.label}>
              <CardContent className="flex items-start justify-between gap-4 p-5 sm:p-6">
                <div className="space-y-1.5 min-w-0">
                  <p className="flex items-center gap-1.5 text-sm font-medium text-ink-secondary">
                    <span aria-hidden="true">{stat.emoji}</span>
                    <span>{stat.label}</span>
                  </p>
                  <p className="text-3xl font-bold tracking-tight text-ink tabular-nums">
                    {stat.value}
                  </p>
                  <p className="text-xs text-ink-muted">{stat.subtext}</p>
                </div>
                <div
                  className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border ${stat.tone}`}
                >
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </div>
              </CardContent>
            </Card>
          );
        })}
      </section>

      {/* Environment Status + Quick Actions */}
      <section className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader>
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <Cpu className="h-5 w-5 text-accent" aria-hidden="true" />
                <CardTitle>🔌 QNX Environment Status</CardTitle>
              </div>
              <CardDescription>
                Live telemetry reported by your local Windows 11 QNX agent
              </CardDescription>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <Button
                variant="outline"
                size="sm"
                onClick={checkConnection}
                disabled={isChecking}
              >
                <RefreshCw
                  className={
                    isChecking ? "h-3.5 w-3.5 animate-spin" : "h-3.5 w-3.5"
                  }
                  aria-hidden="true"
                />
                {isChecking ? "Checking..." : "Check Agent"}
              </Button>
              <Link
                href="/environment"
                className="inline-flex h-8.5 items-center gap-1 rounded-lg border border-border-subtle px-3 text-xs font-medium text-ink hover:bg-elevated/75 transition-colors"
              >
                Details
                <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              {environmentFields.map((field) => (
                <div
                  key={field.label}
                  className="rounded-xl border border-border-subtle bg-elevated/40 px-4 py-3"
                >
                  <div className="text-xs font-medium text-ink-secondary">
                    {field.label}
                  </div>
                  <div
                    className={`mt-1 truncate text-sm font-semibold text-ink ${
                      field.mono ? "font-mono" : ""
                    }`}
                    title={field.value}
                  >
                    {field.value}
                  </div>
                </div>
              ))}
            </div>

            {lastCheckMessage ? (
              <div className="flex items-start gap-2.5 rounded-xl border border-warning/30 bg-warning/10 px-4 py-3 text-sm text-ink">
                <AlertTriangle
                  className="mt-0.5 h-4.5 w-4.5 shrink-0 text-warning"
                  aria-hidden="true"
                />
                <p className="leading-relaxed">{lastCheckMessage}</p>
              </div>
            ) : (
              <div className="flex items-start gap-2.5 rounded-xl border border-border-subtle bg-elevated/35 px-4 py-3 text-sm text-ink-secondary">
                <ServerCog
                  className="mt-0.5 h-4.5 w-4.5 shrink-0 text-accent"
                  aria-hidden="true"
                />
                <p className="leading-relaxed">
                  {status.state === "connected_qnx"
                    ? `Verified ${status.sdpVersion} at ${status.qnxBasePath} (${status.availableTargets.length} qcc targets ready).`
                    : `Local QNX agent (${status.agentUrl}) is offline. Start it with "npm run agent:dev" to verify C:\\QNX\\qnx800_2 and qcc.`}
                </p>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Quick Actions */}
        <Card>
          <CardHeader>
            <div className="space-y-1">
              <CardTitle>⚡ Quick Actions</CardTitle>
              <CardDescription>
                Jump directly into core QNXForge workflows
              </CardDescription>
            </div>
          </CardHeader>
          <CardContent className="space-y-2.5">
            <button
              type="button"
              onClick={() => setNewProjectOpen(true)}
              className="flex w-full items-center justify-between rounded-xl border border-border-subtle bg-elevated/45 px-4 py-3 text-sm font-medium text-ink transition-colors hover:border-border-strong hover:bg-elevated cursor-pointer"
            >
              <span className="flex items-center gap-2.5">
                <FolderPlus className="h-4.5 w-4.5 text-accent" aria-hidden="true" />
                <span>➕ Create Project</span>
              </span>
              <ArrowUpRight className="h-4 w-4 text-ink-secondary" />
            </button>

            <Link
              href="/projects"
              className="flex items-center justify-between rounded-xl border border-border-subtle bg-elevated/45 px-4 py-3 text-sm font-medium text-ink transition-colors hover:border-border-strong hover:bg-elevated"
            >
              <span className="flex items-center gap-2.5">
                <FolderGit2 className="h-4.5 w-4.5 text-accent" aria-hidden="true" />
                <span>📁 Open Project</span>
              </span>
              <ArrowUpRight className="h-4 w-4 text-ink-secondary" />
            </Link>

            <Link
              href="/build-center"
              className="flex items-center justify-between rounded-xl border border-border-subtle bg-elevated/45 px-4 py-3 text-sm font-medium text-ink transition-colors hover:border-border-strong hover:bg-elevated"
            >
              <span className="flex items-center gap-2.5">
                <Hammer
                  className="h-4.5 w-4.5 text-accent-secondary"
                  aria-hidden="true"
                />
                <span>⚡ Start Build</span>
              </span>
              <ArrowUpRight className="h-4 w-4 text-ink-secondary" />
            </Link>

            <Link
              href="/diagnostics"
              className="flex items-center justify-between rounded-xl border border-border-subtle bg-elevated/45 px-4 py-3 text-sm font-medium text-ink transition-colors hover:border-border-strong hover:bg-elevated"
            >
              <span className="flex items-center gap-2.5">
                <Stethoscope className="h-4.5 w-4.5 text-warning" aria-hidden="true" />
                <span>🩺 Analyze Logs</span>
              </span>
              <ArrowUpRight className="h-4 w-4 text-ink-secondary" />
            </Link>

            <Link
              href="/environment"
              className="flex items-center justify-between rounded-xl border border-border-subtle bg-elevated/45 px-4 py-3 text-sm font-medium text-ink transition-colors hover:border-border-strong hover:bg-elevated"
            >
              <span className="flex items-center gap-2.5">
                <ServerCog className="h-4.5 w-4.5 text-success" aria-hidden="true" />
                <span>🔌 Check QNX Environment</span>
              </span>
              <ArrowUpRight className="h-4 w-4 text-ink-secondary" />
            </Link>
          </CardContent>
        </Card>
      </section>

      {/* Build Activity + Build Success Analytics */}
      <section className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader>
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <Activity className="h-5 w-5 text-accent" aria-hidden="true" />
                <CardTitle>🕒 Recent Build Activity</CardTitle>
              </div>
              <CardDescription>
                Chronological log of real QNX builds, exit codes, and durations
              </CardDescription>
            </div>
            <Link
              href="/history"
              className="text-sm font-medium text-accent hover:underline"
            >
              View Build History →
            </Link>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="overflow-x-auto rounded-xl border border-border-subtle">
              <table className="w-full min-w-[580px] border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-border-subtle bg-elevated/55 text-xs font-semibold uppercase tracking-wider text-ink-secondary">
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Project</th>
                    <th className="px-4 py-3">Profile</th>
                    <th className="px-4 py-3">Duration</th>
                    <th className="px-4 py-3">Exit Code</th>
                    <th className="px-4 py-3">Timestamp</th>
                  </tr>
                </thead>
                {overview.recentBuilds.length > 0 ? (
                  <tbody className="divide-y divide-border-subtle">
                    {overview.recentBuilds.map((b) => (
                      <tr
                        key={b.id}
                        className="hover:bg-elevated/30 transition-colors"
                      >
                        <td className="px-4 py-3.5 font-medium">
                          <BuildStatusBadge status={b.status} />
                        </td>
                        <td className="px-4 py-3.5 font-medium text-ink">
                          {b.projectName}
                        </td>
                        <td className="px-4 py-3.5 text-ink-secondary">
                          {b.buildProfile}
                        </td>
                        <td className="px-4 py-3.5 font-mono tabular-nums">
                          {b.durationMs != null
                            ? `${(b.durationMs / 1000).toFixed(2)}s`
                            : "—"}
                        </td>
                        <td className="px-4 py-3.5 font-mono tabular-nums">
                          {b.exitCode ?? "—"}
                        </td>
                        <td className="px-4 py-3.5 font-mono text-xs text-ink-secondary">
                          {b.startedAt}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                ) : null}
              </table>
              {overview.recentBuilds.length === 0 ? (
                <div className="p-5">
                  <EmptyState
                    icon={Terminal}
                    title="No build executions recorded"
                    description="QNXForge only records genuine build executions from your local Windows 11 QNX SDP 8.0 toolchain."
                    actions={
                      <Link
                        href="/build-center"
                        className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border-subtle bg-surface px-4 text-sm font-medium text-ink hover:bg-elevated transition-colors"
                      >
                        ⚡ Open Build Center
                      </Link>
                    }
                  />
                </div>
              ) : null}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <BarChart3
                  className="h-5 w-5 text-accent-secondary"
                  aria-hidden="true"
                />
                <CardTitle>📊 Build Success Analytics</CardTitle>
              </div>
              <CardDescription>
                Success vs. failure rate over recorded builds
              </CardDescription>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between text-sm">
              <div className="flex items-center gap-2">
                <span className="h-3 w-3 rounded-full bg-success" />
                <span className="text-ink-secondary">Successful:</span>
                <span className="font-mono font-semibold text-ink tabular-nums">
                  {overview.stats.successfulBuilds}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <span className="h-3 w-3 rounded-full bg-error" />
                <span className="text-ink-secondary">Failed:</span>
                <span className="font-mono font-semibold text-ink tabular-nums">
                  {overview.stats.failedBuilds}
                </span>
              </div>
            </div>

            <BuildAnalyticsChart
              series={overview.analyticsSeries}
              height={220}
            />
          </CardContent>
        </Card>
      </section>

      {/* Recent Projects */}
      <section>
        <Card>
          <CardHeader>
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <FolderGit2 className="h-5 w-5 text-accent" aria-hidden="true" />
                <CardTitle>📁 Recent Projects</CardTitle>
              </div>
              <CardDescription>
                Registered Windows 11 QNX project directories and target
                architectures
              </CardDescription>
            </div>
            <Link
              href="/projects"
              className="text-sm font-medium text-accent hover:underline"
            >
              Manage Projects →
            </Link>
          </CardHeader>
          <CardContent>
            {overview.recentProjects.length === 0 ? (
              <EmptyState
                icon={FolderGit2}
                title="No QNX projects registered"
                description="Create a new QNX starter project or import an existing QNX SDP 8.0 directory on your Windows 11 machine to inspect configuration files and source code."
                actions={
                  <>
                    <Button
                      variant="primary"
                      size="md"
                      onClick={() => setNewProjectOpen(true)}
                    >
                      <FolderPlus className="h-4 w-4" aria-hidden="true" />
                      Create QNX Project
                    </Button>
                    <Link
                      href="/projects"
                      className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-border-subtle bg-surface px-4 text-sm font-medium text-ink hover:bg-elevated transition-colors"
                    >
                      Open Projects View
                    </Link>
                  </>
                }
              />
            ) : (
              <div className="overflow-x-auto rounded-xl border border-border-subtle">
                <table className="w-full min-w-[640px] border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b border-border-subtle bg-elevated/55 text-xs font-semibold uppercase tracking-wider text-ink-secondary">
                      <th className="px-4 py-3">Project</th>
                      <th className="px-4 py-3">Location</th>
                      <th className="px-4 py-3">Target</th>
                      <th className="px-4 py-3">Last Build</th>
                      <th className="px-4 py-3 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border-subtle">
                    {overview.recentProjects.map((project) => (
                      <tr
                        key={project.id}
                        className="hover:bg-elevated/30 transition-colors"
                      >
                        <td className="px-4 py-3.5 font-semibold text-ink">
                          {project.name}
                        </td>
                        <td className="px-4 py-3.5 font-mono text-xs text-ink-secondary max-w-[280px] truncate">
                          {project.directory}
                        </td>
                        <td className="px-4 py-3.5">
                          <Badge tone="accent">
                            {project.targetArchitecture}
                          </Badge>
                        </td>
                        <td className="px-4 py-3.5">
                          {project.lastBuild ? (
                            <BuildStatusBadge status={project.lastBuild.status} />
                          ) : (
                            <span className="text-ink-secondary">
                              No builds yet
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-3.5 text-right">
                          <Link
                            href={`/projects/${project.id}`}
                            className="inline-flex h-8.5 items-center gap-1.5 rounded-lg border border-border-subtle px-3 text-xs font-medium text-ink hover:bg-elevated"
                          >
                            Open
                            <ArrowUpRight className="h-3.5 w-3.5" />
                          </Link>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>
      </section>

      <ProjectFormModal
        open={newProjectOpen}
        initialMode="scaffold"
        onClose={() => setNewProjectOpen(false)}
        onCreated={() => {
          void loadOverview();
        }}
      />
    </div>
  );
}
