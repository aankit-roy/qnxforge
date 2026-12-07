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
import { Modal } from "@/components/ui/modal";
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
  const [quickBuildOpen, setQuickBuildOpen] = useState(false);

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
      value: String(overview.stats.totalProjects),
      subtext:
        overview.stats.totalProjects === 0
          ? "No QNX directories registered"
          : "Registered in SQLite workspace",
      icon: FolderGit2,
      tone: "text-accent bg-accent/12 border-accent/20",
    },
    {
      label: "Total Builds",
      value: String(overview.stats.totalBuilds),
      subtext:
        overview.stats.totalBuilds === 0
          ? "No build executions recorded"
          : "Persisted build executions",
      icon: Hammer,
      tone: "text-accent-secondary bg-accent-secondary/12 border-accent-secondary/20",
    },
    {
      label: "Successful Builds",
      value: String(overview.stats.successfulBuilds),
      subtext:
        overview.stats.totalBuilds === 0
          ? "Awaiting first verified build"
          : "Verified exit code 0",
      icon: CheckCircle2,
      tone: "text-success bg-success/12 border-success/20",
    },
    {
      label: "Failed Builds",
      value: String(overview.stats.failedBuilds),
      subtext:
        overview.stats.failedBuilds === 0
          ? "No build failures recorded"
          : "Check Diagnostics for root cause",
      icon: XCircle,
      tone: "text-error bg-error/12 border-error/20",
    },
  ];

  const environmentFields = [
    {
      label: "Agent Status",
      value:
        status.state === "connected_qnx"
          ? "Connected"
          : status.state === "agent_no_toolchain"
          ? "Connected (No Toolchain)"
          : status.state === "demo"
          ? "Demo Mode"
          : "Disconnected",
      mono: false,
    },
    {
      label: "QNX SDP Version",
      value: status.sdpVersion ?? "Not detected (Agent offline)",
      mono: true,
    },
    {
      label: "Compiler Availability (qcc)",
      value: status.qccAvailable ? "Available" : "Unavailable",
      mono: false,
    },
    {
      label: "Compiler Version",
      value: status.qccVersion ?? "—",
      mono: true,
    },
    {
      label: "Environment Config",
      value: status.environmentConfigured
        ? "QNX_HOST & QNX_TARGET verified"
        : "Unverified",
      mono: false,
    },
    {
      label: "Last Successful Connection",
      value: status.lastConnectedAt ?? "Never",
      mono: true,
    },
  ];

  return (
    <div className="space-y-6">
      {/* Dashboard Header */}
      <section className="flex flex-col gap-4 rounded-xl border border-border-subtle bg-surface p-5 shadow-[var(--shadow-card)] lg:flex-row lg:items-center lg:justify-between">
        <div className="space-y-1.5 min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone="accent">QNX SDP 8.0 Workspace</Badge>
            <span className="text-xs text-ink-secondary" suppressHydrationWarning>
              {formattedDate}
            </span>
          </div>
          <h1 className="text-xl font-semibold tracking-tight text-ink sm:text-2xl">
            Welcome to QNXForge
          </h1>
          <p className="text-xs text-ink-secondary sm:text-sm">
            Workspace:{" "}
            <span className="font-medium text-ink">
              Local Windows 11 Workspace
            </span>{" "}
            — Build. Analyze. Debug. Simplify QNX Development.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <AgentStatusBadge state={status.state} />
          <Button
            variant="outline"
            size="md"
            onClick={() => setNewProjectOpen(true)}
          >
            <FolderPlus className="h-3.5 w-3.5" aria-hidden="true" />
            New Project
          </Button>
          <Button
            variant="primary"
            size="md"
            onClick={() => setQuickBuildOpen(true)}
          >
            <Play className="h-3.5 w-3.5" aria-hidden="true" />
            Quick Build
          </Button>
        </div>
      </section>

      {/* Overview Statistics */}
      <section
        aria-label="Workspace statistics"
        className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4"
      >
        {stats.map((stat) => {
          const Icon = stat.icon;
          return (
            <Card key={stat.label}>
              <CardContent className="flex items-start justify-between gap-3 p-4">
                <div className="space-y-1 min-w-0">
                  <p className="text-xs font-medium text-ink-secondary">
                    {stat.label}
                  </p>
                  <p className="text-2xl font-semibold tracking-tight text-ink tabular-nums">
                    {stat.value}
                  </p>
                  <p className="text-[11px] text-ink-muted">{stat.subtext}</p>
                </div>
                <div
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border ${stat.tone}`}
                >
                  <Icon className="h-4 w-4" aria-hidden="true" />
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
            <div className="space-y-0.5">
              <div className="flex items-center gap-2">
                <Cpu className="h-4 w-4 text-accent" aria-hidden="true" />
                <CardTitle>QNX Environment Status</CardTitle>
              </div>
              <CardDescription>
                Live state reported by the local Windows 11 QNX agent. Values
                remain unverified until the agent connects.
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
                className="inline-flex h-7 items-center gap-1 rounded-md border border-border-subtle px-2.5 text-xs font-medium text-ink hover:bg-elevated/70 transition-colors"
              >
                Details
                <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {environmentFields.map((field) => (
                <div
                  key={field.label}
                  className="rounded-lg border border-border-subtle bg-elevated/40 px-3.5 py-2.5"
                >
                  <div className="text-[11px] font-medium text-ink-secondary">
                    {field.label}
                  </div>
                  <div
                    className={`mt-1 truncate text-xs font-medium text-ink ${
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
              <div className="flex items-start gap-2.5 rounded-lg border border-warning/30 bg-warning/10 px-3.5 py-2.5 text-xs text-ink">
                <AlertTriangle
                  className="mt-0.5 h-4 w-4 shrink-0 text-warning"
                  aria-hidden="true"
                />
                <p className="leading-relaxed">{lastCheckMessage}</p>
              </div>
            ) : (
              <div className="flex items-start gap-2.5 rounded-lg border border-border-subtle bg-elevated/30 px-3.5 py-2.5 text-xs text-ink-secondary">
                <ServerCog
                  className="mt-0.5 h-4 w-4 shrink-0 text-accent"
                  aria-hidden="true"
                />
                <p className="leading-relaxed">
                  Local QNX agent ({status.agentUrl}) is currently disconnected.
                  QNX SDP 8.0 detection (<code className="font-mono text-ink">C:\QNX\qnx800_2</code>) and{" "}
                  <code className="font-mono text-ink">qcc</code> verification
                  will be enabled in Phase 3 without simulating toolchain
                  responses.
                </p>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Quick Actions */}
        <Card>
          <CardHeader>
            <div className="space-y-0.5">
              <CardTitle>Quick Actions</CardTitle>
              <CardDescription>
                Core engineering workflows across QNXForge
              </CardDescription>
            </div>
          </CardHeader>
          <CardContent className="space-y-2">
            <button
              type="button"
              onClick={() => setNewProjectOpen(true)}
              className="flex w-full items-center justify-between rounded-lg border border-border-subtle bg-elevated/40 px-3.5 py-2.5 text-xs font-medium text-ink transition-colors hover:border-border-strong hover:bg-elevated cursor-pointer"
            >
              <span className="flex items-center gap-2.5">
                <FolderPlus className="h-4 w-4 text-accent" aria-hidden="true" />
                Create Project
              </span>
              <Badge tone="success">Active</Badge>
            </button>

            <Link
              href="/projects"
              className="flex items-center justify-between rounded-lg border border-border-subtle bg-elevated/40 px-3.5 py-2.5 text-xs font-medium text-ink transition-colors hover:border-border-strong hover:bg-elevated"
            >
              <span className="flex items-center gap-2.5">
                <FolderGit2 className="h-4 w-4 text-accent" aria-hidden="true" />
                Open Project
              </span>
              <Badge tone="success">Active</Badge>
            </Link>

            <Link
              href="/build-center"
              className="flex items-center justify-between rounded-lg border border-border-subtle bg-elevated/40 px-3.5 py-2.5 text-xs font-medium text-ink transition-colors hover:border-border-strong hover:bg-elevated"
            >
              <span className="flex items-center gap-2.5">
                <Hammer
                  className="h-4 w-4 text-accent-secondary"
                  aria-hidden="true"
                />
                Start Build
              </span>
              <Badge tone="neutral">Phase 4</Badge>
            </Link>

            <Link
              href="/diagnostics"
              className="flex items-center justify-between rounded-lg border border-border-subtle bg-elevated/40 px-3.5 py-2.5 text-xs font-medium text-ink transition-colors hover:border-border-strong hover:bg-elevated"
            >
              <span className="flex items-center gap-2.5">
                <Stethoscope className="h-4 w-4 text-warning" aria-hidden="true" />
                Analyze Logs
              </span>
              <Badge tone="neutral">Phase 5</Badge>
            </Link>

            <Link
              href="/environment"
              className="flex items-center justify-between rounded-lg border border-border-subtle bg-elevated/40 px-3.5 py-2.5 text-xs font-medium text-ink transition-colors hover:border-border-strong hover:bg-elevated"
            >
              <span className="flex items-center gap-2.5">
                <ServerCog className="h-4 w-4 text-success" aria-hidden="true" />
                Check QNX Environment
              </span>
              <Badge tone="neutral">Phase 3</Badge>
            </Link>
          </CardContent>
        </Card>
      </section>

      {/* Build Activity + Build Success Analytics */}
      <section className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader>
            <div className="space-y-0.5">
              <div className="flex items-center gap-2">
                <Activity className="h-4 w-4 text-accent" aria-hidden="true" />
                <CardTitle>Recent Build Activity</CardTitle>
              </div>
              <CardDescription>
                Chronological log of real QNX builds, exit codes, and durations
              </CardDescription>
            </div>
            <Link
              href="/history"
              className="text-xs font-medium text-accent hover:underline"
            >
              View Build History
            </Link>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="overflow-x-auto rounded-lg border border-border-subtle">
              <table className="w-full min-w-[540px] border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-border-subtle bg-elevated/50 text-[11px] font-semibold uppercase tracking-wider text-ink-secondary">
                    <th className="px-3.5 py-2.5">Status</th>
                    <th className="px-3.5 py-2.5">Project</th>
                    <th className="px-3.5 py-2.5">Profile</th>
                    <th className="px-3.5 py-2.5">Duration</th>
                    <th className="px-3.5 py-2.5">Exit Code</th>
                    <th className="px-3.5 py-2.5">Timestamp</th>
                  </tr>
                </thead>
                {overview.recentBuilds.length > 0 ? (
                  <tbody className="divide-y divide-border-subtle">
                    {overview.recentBuilds.map((b) => (
                      <tr key={b.id}>
                        <td className="px-3.5 py-2.5 font-medium">{b.status}</td>
                        <td className="px-3.5 py-2.5">{b.projectName}</td>
                        <td className="px-3.5 py-2.5">{b.buildProfile}</td>
                        <td className="px-3.5 py-2.5 font-mono">
                          {b.durationMs != null ? `${b.durationMs} ms` : "—"}
                        </td>
                        <td className="px-3.5 py-2.5 font-mono">
                          {b.exitCode ?? "—"}
                        </td>
                        <td className="px-3.5 py-2.5 font-mono">
                          {b.startedAt}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                ) : null}
              </table>
              {overview.recentBuilds.length === 0 ? (
                <div className="p-4">
                  <EmptyState
                    icon={Terminal}
                    title="No build executions recorded"
                    description="QNXForge only records genuine build executions from your local Windows 11 QNX SDP 8.0 toolchain. Connect the local agent in Phase 3 to start building in Phase 4."
                    actions={
                      <Link
                        href="/build-center"
                        className="inline-flex h-7 items-center gap-1.5 rounded-md border border-border-subtle bg-surface px-3 text-xs font-medium text-ink hover:bg-elevated transition-colors"
                      >
                        Inspect Build Center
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
            <div className="space-y-0.5">
              <div className="flex items-center gap-2">
                <BarChart3
                  className="h-4 w-4 text-accent-secondary"
                  aria-hidden="true"
                />
                <CardTitle>Build Success Analytics</CardTitle>
              </div>
              <CardDescription>
                Success vs. failure rate over recorded builds
              </CardDescription>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between text-xs">
              <div className="flex items-center gap-2">
                <span className="h-2.5 w-2.5 rounded-full bg-success" />
                <span className="text-ink-secondary">Successful:</span>
                <span className="font-mono font-semibold text-ink tabular-nums">
                  {overview.stats.successfulBuilds}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <span className="h-2.5 w-2.5 rounded-full bg-error" />
                <span className="text-ink-secondary">Failed:</span>
                <span className="font-mono font-semibold text-ink tabular-nums">
                  {overview.stats.failedBuilds}
                </span>
              </div>
            </div>

            <EmptyState
              icon={BarChart3}
              title="Insufficient build history"
              description="Charts appear automatically once SQLite stores verified QNX build records."
              className="py-8"
            />
          </CardContent>
        </Card>
      </section>

      {/* Recent Projects */}
      <section>
        <Card>
          <CardHeader>
            <div className="space-y-0.5">
              <div className="flex items-center gap-2">
                <FolderGit2 className="h-4 w-4 text-accent" aria-hidden="true" />
                <CardTitle>Recent Projects</CardTitle>
              </div>
              <CardDescription>
                Registered Windows 11 QNX project directories and target
                architectures
              </CardDescription>
            </div>
            <Link
              href="/projects"
              className="text-xs font-medium text-accent hover:underline"
            >
              Manage Projects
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
                      size="sm"
                      onClick={() => setNewProjectOpen(true)}
                    >
                      <FolderPlus className="h-3.5 w-3.5" aria-hidden="true" />
                      Create QNX Project
                    </Button>
                    <Link
                      href="/projects"
                      className="inline-flex h-7 items-center gap-1 rounded-md border border-border-subtle bg-surface px-3 text-xs font-medium text-ink hover:bg-elevated transition-colors"
                    >
                      Open Projects View
                    </Link>
                  </>
                }
              />
            ) : (
              <div className="overflow-x-auto rounded-lg border border-border-subtle">
                <table className="w-full min-w-[600px] border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-border-subtle bg-elevated/50 text-[11px] font-semibold uppercase tracking-wider text-ink-secondary">
                      <th className="px-3.5 py-2.5">Project</th>
                      <th className="px-3.5 py-2.5">Location</th>
                      <th className="px-3.5 py-2.5">Target</th>
                      <th className="px-3.5 py-2.5">Last Build</th>
                      <th className="px-3.5 py-2.5 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border-subtle">
                    {overview.recentProjects.map((project) => (
                      <tr
                        key={project.id}
                        className="hover:bg-elevated/30 transition-colors"
                      >
                        <td className="px-3.5 py-2.5 font-medium text-ink">
                          {project.name}
                        </td>
                        <td className="px-3.5 py-2.5 font-mono text-[11px] text-ink-secondary max-w-[260px] truncate">
                          {project.directory}
                        </td>
                        <td className="px-3.5 py-2.5">
                          <Badge tone="accent">
                            {project.targetArchitecture}
                          </Badge>
                        </td>
                        <td className="px-3.5 py-2.5 text-ink-secondary">
                          {project.lastBuild
                            ? project.lastBuild.status
                            : "No builds yet"}
                        </td>
                        <td className="px-3.5 py-2.5 text-right">
                          <Link
                            href={`/projects/${project.id}`}
                            className="inline-flex h-7 items-center gap-1 rounded-md border border-border-subtle px-2.5 text-xs font-medium text-ink hover:bg-elevated"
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

      <Modal
        open={quickBuildOpen}
        onClose={() => setQuickBuildOpen(false)}
        title="QNX Build Pre-Flight Check"
        description="Builds cannot run until the local QNX agent (Phase 3) and Build Center (Phase 4) are active."
        footer={
          <>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setQuickBuildOpen(false)}
            >
              Close
            </Button>
            <Link
              href="/environment"
              onClick={() => setQuickBuildOpen(false)}
              className="inline-flex h-7 items-center rounded-md bg-accent px-3 text-xs font-medium text-white hover:bg-accent-hover transition-colors"
            >
              Open QNX Environment
            </Link>
          </>
        }
      >
        <div className="space-y-2.5">
          <p>
            QNXForge never simulates compilation or fabricates compiler output.
            Current readiness:
          </p>
          <ul className="list-disc space-y-1 pl-5 text-ink">
            <li>
              Projects registered:{" "}
              <strong>{overview.stats.totalProjects}</strong>
            </li>
            <li>
              Phase 3: Connect the authenticated local Windows 11 agent to{" "}
              <code className="font-mono">C:\QNX\qnx800_2</code>.
            </li>
            <li>Phase 4: Trigger builds from the Build Center.</li>
          </ul>
        </div>
      </Modal>
    </div>
  );
}
