"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  Binary,
  Cpu,
  FolderGit2,
  Hammer,
  Play,
  RefreshCw,
  RotateCcw,
  Square,
  Trash,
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
import type {
  BuildAction,
  BuildDetailWithLogs,
  BuildLogLine,
  BuildMode,
  BuildRecordSummary,
} from "@/types/build";
import type { ProjectSummary } from "@/types/project";
import { BuildStatusBadge } from "./build-status-badge";
import { CompilerTerminalViewer } from "./compiler-terminal-viewer";

const FLAG_OPTIONS = ["-Wall", "-Wextra", "-Werror", "-g", "-O0", "-O2"] as const;

interface ArtifactInspectionPayload {
  projectDirectory: string;
  mkifsAvailable: boolean;
  mkqnximageAvailable: boolean;
  qemuAvailable: boolean;
  qemuBinary: string | null;
  artifacts: {
    relativePath: string;
    sizeBytes: number;
    elfClass: string | null;
    machine: string | null;
    elfType: string | null;
    neededLibraries: string[];
    sections: {
      text: number;
      data: number;
      bss: number;
      dec: number;
    } | null;
  }[];
}

export function BuildCenterWorkspace() {
  const { status: agentStatus } = useAgentStatus();

  const [projects, setProjects] = useState<ProjectSummary[]>([]);
  const [recentBuilds, setRecentBuilds] = useState<BuildRecordSummary[]>([]);
  const [selectedProjectId, setSelectedProjectId] = useState<string>("");

  const [mode, setMode] = useState<BuildMode>("make");
  const [targetVariant, setTargetVariant] = useState<string>("");
  const [buildProfile, setBuildProfile] = useState<"debug" | "release">("debug");
  const [selectedFlags, setSelectedFlags] = useState<string[]>([
    "-Wall",
    "-Wextra",
    "-g",
    "-O0",
  ]);
  const [timeoutSeconds, setTimeoutSeconds] = useState<number>(120);

  const [activeBuild, setActiveBuild] = useState<BuildRecordSummary | null>(
    null
  );
  const [logs, setLogs] = useState<BuildLogLine[]>([]);
  const [lastSeq, setLastSeq] = useState<number>(0);
  const [starting, setStarting] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [elapsedMs, setElapsedMs] = useState<number>(0);
  const [artifactReport, setArtifactReport] =
    useState<ArtifactInspectionPayload | null>(null);
  const [inspectingArtifact, setInspectingArtifact] = useState(false);
  const [artifactError, setArtifactError] = useState<string | null>(null);

  const lastSeqRef = useRef(0);
  useEffect(() => {
    lastSeqRef.current = lastSeq;
  }, [lastSeq]);

  const loadInitial = useCallback(async () => {
    try {
      const [projRes, buildsRes] = await Promise.all([
        fetch("/api/projects", { cache: "no-store" }),
        fetch("/api/builds?limit=15", { cache: "no-store" }),
      ]);
      if (projRes.ok) {
        const pData = await projRes.json();
        const list: ProjectSummary[] = pData.projects ?? [];
        setProjects(list);
        if (list.length > 0) {
          setSelectedProjectId((prev) => prev || list[0].id);
        }
      }
      if (buildsRes.ok) {
        const bData = await buildsRes.json();
        setRecentBuilds(bData.builds ?? []);
      }
    } catch {
      // Ignore transient initial load errors
    }
  }, []);

  useEffect(() => {
    let active = true;
    Promise.all([
      fetch("/api/projects", { cache: "no-store" }).then((r) =>
        r.ok ? r.json() : null
      ),
      fetch("/api/builds?limit=15", { cache: "no-store" }).then((r) =>
        r.ok ? r.json() : null
      ),
    ])
      .then(([pData, bData]) => {
        if (!active) return;
        if (pData?.projects) {
          const list: ProjectSummary[] = pData.projects;
          setProjects(list);
          if (list.length > 0) {
            setSelectedProjectId(list[0].id);
          }
        }
        if (bData?.builds) {
          setRecentBuilds(bData.builds);
        }
      })
      .catch(() => {
        // Keep initial empty state
      });
    return () => {
      active = false;
    };
  }, []);

  // Derive default verified target from connected agent & selected project
  const verifiedTargets = agentStatus.availableTargets;
  const selectedProject = useMemo(
    () => projects.find((p) => p.id === selectedProjectId) ?? null,
    [projects, selectedProjectId]
  );

  const effectiveTargetVariant = useMemo(() => {
    if (
      targetVariant &&
      verifiedTargets.some((t) => t.name === targetVariant)
    ) {
      return targetVariant;
    }
    if (verifiedTargets.length === 0) {
      return "";
    }
    if (selectedProject) {
      const archMatch = verifiedTargets.find((t) =>
        t.name.includes(selectedProject.targetArchitecture)
      );
      if (archMatch) return archMatch.name;
    }
    return (
      verifiedTargets.find((t) => t.isDefault)?.name ?? verifiedTargets[0].name
    );
  }, [targetVariant, verifiedTargets, selectedProject]);

  const isRunning =
    activeBuild?.status === "QUEUED" || activeBuild?.status === "RUNNING";

  // Poll active build logs incrementally until terminal state
  useEffect(() => {
    if (!activeBuild || !isRunning) {
      return;
    }
    const buildId = activeBuild.id;
    const interval = window.setInterval(async () => {
      try {
        const res = await fetch(
          `/api/builds/${encodeURIComponent(buildId)}?afterSeq=${lastSeqRef.current + 1}`,
          { cache: "no-store" }
        );
        if (!res.ok) return;
        const data: BuildDetailWithLogs = await res.json();
        setActiveBuild(data.build);
        if (data.logs.length > 0) {
          setLogs((prev) => {
            const seen = new Set(prev.map((l) => l.seq));
            const next = [...prev];
            for (const line of data.logs) {
              if (!seen.has(line.seq)) {
                next.push(line);
              }
            }
            return next;
          });
          const maxSeq = data.logs[data.logs.length - 1].seq;
          setLastSeq((prev) => Math.max(prev, maxSeq));
        }
        if (
          data.build.status !== "QUEUED" &&
          data.build.status !== "RUNNING"
        ) {
          void loadInitial();
        }
      } catch {
        // Keep polling on transient error
      }
    }, 550);

    return () => window.clearInterval(interval);
  }, [activeBuild, isRunning, loadInitial]);

  // Live elapsed timer while running
  useEffect(() => {
    if (!activeBuild || !isRunning) {
      return;
    }
    const startedMs = new Date(activeBuild.startedAt).getTime();
    const timer = window.setInterval(() => {
      setElapsedMs(Math.max(0, Date.now() - startedMs));
    }, 200);
    return () => window.clearInterval(timer);
  }, [activeBuild, isRunning]);

  const toggleFlag = (flag: string) => {
    setSelectedFlags((prev) =>
      prev.includes(flag) ? prev.filter((f) => f !== flag) : [...prev, flag]
    );
  };

  const handleProfileChange = (profile: "debug" | "release") => {
    setBuildProfile(profile);
    if (profile === "release") {
      setSelectedFlags(["-Wall", "-O2"]);
    } else {
      setSelectedFlags(["-Wall", "-Wextra", "-g", "-O0"]);
    }
  };

  const handleTriggerBuild = async (action: BuildAction) => {
    if (!selectedProject || !effectiveTargetVariant) {
      return;
    }
    setStarting(true);
    setActionError(null);
    setArtifactReport(null);
    setArtifactError(null);
    setLogs([]);
    setLastSeq(0);
    setElapsedMs(0);

    try {
      const res = await fetch("/api/builds", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          projectId: selectedProject.id,
          mode,
          action,
          targetVariant: effectiveTargetVariant,
          buildProfile,
          flags: selectedFlags,
          timeoutSeconds,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setActionError(data.error ?? "Failed to start QNX build.");
        return;
      }

      const detail = data as BuildDetailWithLogs;
      setActiveBuild(detail.build);
      setLogs(detail.logs);
      if (detail.logs.length > 0) {
        setLastSeq(detail.logs[detail.logs.length - 1].seq);
      }
      if (detail.build.durationMs != null) {
        setElapsedMs(detail.build.durationMs);
      }
      void loadInitial();
    } catch {
      setActionError("Network error while starting build.");
    } finally {
      setStarting(false);
    }
  };

  const handleCancelBuild = async () => {
    if (!activeBuild) return;
    setCancelling(true);
    try {
      const res = await fetch(
        `/api/builds/${encodeURIComponent(activeBuild.id)}/cancel`,
        { method: "POST" }
      );
      if (res.ok) {
        const detail: BuildDetailWithLogs = await res.json();
        setActiveBuild(detail.build);
        setLogs(detail.logs);
        if (detail.logs.length > 0) {
          setLastSeq(detail.logs[detail.logs.length - 1].seq);
        }
        void loadInitial();
      }
    } finally {
      setCancelling(false);
    }
  };

  const handleInspectExistingBuild = async (buildId: string) => {
    setActionError(null);
    setArtifactReport(null);
    setArtifactError(null);
    const res = await fetch(`/api/builds/${encodeURIComponent(buildId)}`, {
      cache: "no-store",
    });
    if (res.ok) {
      const detail: BuildDetailWithLogs = await res.json();
      setActiveBuild(detail.build);
      setLogs(detail.logs);
      setLastSeq(
        detail.logs.length > 0 ? detail.logs[detail.logs.length - 1].seq : 0
      );
      setElapsedMs(detail.build.durationMs ?? 0);
    }
  };

  const handleInspectArtifact = async () => {
    if (!activeBuild) return;
    setInspectingArtifact(true);
    setArtifactError(null);
    try {
      const res = await fetch(
        `/api/builds/${encodeURIComponent(activeBuild.id)}/inspect-artifact`,
        { method: "POST" }
      );
      const data = await res.json();
      if (!res.ok) {
        setArtifactError(data.error ?? "Failed to inspect compiled ELF.");
        return;
      }
      setArtifactReport(data as ArtifactInspectionPayload);
    } catch {
      setArtifactError("Unable to reach artifact inspection API.");
    } finally {
      setInspectingArtifact(false);
    }
  };

  const commandPreview = useMemo(() => {
    if (!effectiveTargetVariant) {
      return "Connect local agent to verify qcc targets";
    }
    const flagsStr = selectedFlags.join(" ");
    if (mode === "make") {
      return `make TARGET_VARIANT=${effectiveTargetVariant}${
        flagsStr ? ` CFLAGS="${flagsStr}"` : ""
      } all`;
    }
    const bin = mode === "qpp" ? "q++" : "qcc";
    return `${bin} -V${effectiveTargetVariant}${flagsStr ? ` ${flagsStr}` : ""} -o build/... <sources>`;
  }, [mode, effectiveTargetVariant, selectedFlags]);

  const canBuild =
    agentStatus.state === "connected_qnx" &&
    Boolean(selectedProject) &&
    Boolean(effectiveTargetVariant) &&
    !starting &&
    !isRunning;

  return (
    <div className="space-y-7">
      {/* Header */}
      <section className="flex flex-col gap-5 rounded-2xl border border-border-subtle bg-surface p-6 shadow-[var(--shadow-card)] lg:flex-row lg:items-center lg:justify-between">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-2xl font-bold tracking-tight text-ink sm:text-3xl">
              ⚡ Build Center
            </h1>
            <AgentStatusBadge state={agentStatus.state} />
          </div>
          <p className="text-sm text-ink-secondary leading-relaxed">
            Configure QNX SDP 8.0 target variants, execute real{" "}
            <code className="font-mono text-ink">make</code> /{" "}
            <code className="font-mono text-ink">qcc</code> builds, and stream
            live compiler output.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <Button
            variant="primary"
            size="md"
            disabled={!canBuild}
            onClick={() => void handleTriggerBuild("build")}
          >
            <Play className="h-4 w-4" />
            {starting ? "Starting..." : "Start Build"}
          </Button>
          <Button
            variant="outline"
            size="md"
            disabled={!canBuild}
            onClick={() => void handleTriggerBuild("rebuild")}
          >
            <RotateCcw className="h-4 w-4" />
            Rebuild
          </Button>
          <Button
            variant="outline"
            size="md"
            disabled={!canBuild}
            onClick={() => void handleTriggerBuild("clean")}
          >
            <Trash className="h-4 w-4" />
            Clean
          </Button>
          <Button
            variant="danger"
            size="md"
            disabled={!isRunning || cancelling}
            onClick={() => void handleCancelBuild()}
          >
            <Square className="h-4 w-4" />
            {cancelling ? "Cancelling..." : "Cancel"}
          </Button>
        </div>
      </section>

      {/* Pre-flight Alerts */}
      {agentStatus.state !== "connected_qnx" ? (
        <div className="flex flex-col gap-3 rounded-2xl border border-warning/35 bg-warning/10 p-5 text-sm sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-warning" />
            <div className="space-y-0.5">
              <p className="font-semibold text-ink">
                ⚠️ QNX SDP 8.0 Toolchain Not Connected
              </p>
              <p className="text-ink-secondary">
                Builds are disabled until the authenticated local Windows agent
                is running and verified.
              </p>
            </div>
          </div>
          <Link
            href="/environment"
            className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-lg border border-border-subtle bg-surface px-4 text-sm font-medium text-ink hover:bg-elevated transition-colors"
          >
            🔌 Open QNX Environment
          </Link>
        </div>
      ) : null}

      {actionError ? (
        <div className="flex items-start gap-3 rounded-2xl border border-error/35 bg-error/10 px-5 py-4 text-sm text-error">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" />
          <span>{actionError}</span>
        </div>
      ) : null}

      {/* Build Configuration + Status */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader>
            <div className="flex items-center gap-2.5">
              <Hammer className="h-4.5 w-4.5 text-accent" />
              <CardTitle>🛠️ Build Configuration</CardTitle>
            </div>
            {selectedProject ? (
              <span className="max-w-xs truncate font-mono text-xs text-ink-secondary">
                {selectedProject.directory}
              </span>
            ) : null}
          </CardHeader>
          <CardContent className="space-y-5">
            {projects.length === 0 ? (
              <EmptyState
                icon={FolderGit2}
                title="No registered QNX projects"
                description="Create or import a QNX project first before running a build."
                actions={
                  <Link
                    href="/projects"
                    className="inline-flex h-10 items-center rounded-lg bg-accent px-4 text-sm font-medium text-white hover:bg-accent-hover"
                  >
                    📁 Go to Projects
                  </Link>
                }
              />
            ) : (
              <>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                  <label className="space-y-1.5 sm:col-span-2">
                    <span className="text-xs font-semibold text-ink">
                      QNX Project
                    </span>
                    <select
                      value={selectedProjectId}
                      onChange={(e) => setSelectedProjectId(e.target.value)}
                      className="h-10 w-full rounded-lg border border-border-subtle bg-canvas px-3 text-sm text-ink focus:border-accent focus:outline-none"
                    >
                      {projects.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name} ({p.targetArchitecture})
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="space-y-1.5">
                    <span className="text-xs font-semibold text-ink">
                      Build Mode
                    </span>
                    <select
                      value={mode}
                      onChange={(e) => setMode(e.target.value as BuildMode)}
                      className="h-10 w-full rounded-lg border border-border-subtle bg-canvas px-3 text-sm text-ink focus:border-accent focus:outline-none"
                    >
                      <option value="make">QNX Make (Makefile)</option>
                      <option value="qcc">Direct qcc (C)</option>
                      <option value="qpp">Direct q++ (C++)</option>
                    </select>
                  </label>

                  <label className="space-y-1.5">
                    <span className="text-xs font-semibold text-ink">
                      Build Profile
                    </span>
                    <select
                      value={buildProfile}
                      onChange={(e) =>
                        handleProfileChange(
                          e.target.value as "debug" | "release"
                        )
                      }
                      className="h-10 w-full rounded-lg border border-border-subtle bg-canvas px-3 text-sm text-ink focus:border-accent focus:outline-none"
                    >
                      <option value="debug">debug</option>
                      <option value="release">release</option>
                    </select>
                  </label>

                  <label className="space-y-1.5 sm:col-span-3">
                    <span className="text-xs font-semibold text-ink">
                      Verified qcc -V Target Variant
                    </span>
                    <select
                      value={effectiveTargetVariant}
                      onChange={(e) => setTargetVariant(e.target.value)}
                      disabled={verifiedTargets.length === 0}
                      className="h-10 w-full rounded-lg border border-border-subtle bg-canvas px-3 font-mono text-sm text-ink focus:border-accent focus:outline-none disabled:opacity-60"
                    >
                      {verifiedTargets.length === 0 ? (
                        <option value="">
                          Unavailable (connect local agent)
                        </option>
                      ) : (
                        verifiedTargets.map((t) => (
                          <option key={t.name} value={t.name}>
                            {t.name}
                            {t.isDefault ? " (default)" : ""}
                          </option>
                        ))
                      )}
                    </select>
                  </label>

                  <label className="space-y-1.5">
                    <span className="text-xs font-semibold text-ink">
                      Timeout (sec)
                    </span>
                    <input
                      type="number"
                      min={5}
                      max={600}
                      value={timeoutSeconds}
                      onChange={(e) =>
                        setTimeoutSeconds(
                          Math.min(600, Math.max(5, Number(e.target.value) || 120))
                        )
                      }
                      className="h-10 w-full rounded-lg border border-border-subtle bg-canvas px-3 font-mono text-sm text-ink focus:border-accent focus:outline-none"
                    />
                  </label>
                </div>

                {/* Verified Flags */}
                <div className="space-y-2">
                  <span className="text-xs font-semibold text-ink">
                    Verified Compiler Flags
                  </span>
                  <div className="flex flex-wrap gap-2">
                    {FLAG_OPTIONS.map((flag) => {
                      const active = selectedFlags.includes(flag);
                      return (
                        <button
                          key={flag}
                          type="button"
                          onClick={() => toggleFlag(flag)}
                          aria-pressed={active}
                          className={`rounded-lg border px-3 py-1.5 font-mono text-xs transition-colors cursor-pointer ${
                            active
                              ? "border-accent/45 bg-accent/15 text-accent font-semibold"
                              : "border-border-subtle bg-elevated/40 text-ink-secondary hover:text-ink"
                          }`}
                        >
                          {flag}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Command Preview */}
                <div className="rounded-xl border border-border-subtle bg-elevated/40 px-4 py-3 text-sm">
                  <div className="text-xs font-semibold uppercase tracking-wider text-ink-secondary">
                    Sanitized Execution Preview
                  </div>
                  <code className="mt-1.5 block break-all font-mono text-xs text-ink">
                    {commandPreview}
                  </code>
                </div>
              </>
            )}
          </CardContent>
        </Card>

        {/* Active Execution Status */}
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2.5">
              <Cpu className="h-4.5 w-4.5 text-accent-secondary" />
              <CardTitle>📈 Execution Progress</CardTitle>
            </div>
            {activeBuild ? <BuildStatusBadge status={activeBuild.status} /> : null}
          </CardHeader>
          <CardContent className="space-y-4 text-sm">
            {!activeBuild ? (
              <EmptyState
                icon={Hammer}
                title="No active build"
                description="Select a project and click Start Build, or select a previous build below."
                className="py-8"
              />
            ) : (
              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-xl border border-border-subtle bg-elevated/35 p-3.5">
                  <div className="text-xs text-ink-secondary">Project</div>
                  <div className="mt-1 truncate font-semibold text-ink">
                    {activeBuild.projectName}
                  </div>
                </div>
                <div className="rounded-xl border border-border-subtle bg-elevated/35 p-3.5">
                  <div className="text-xs text-ink-secondary">Duration</div>
                  <div className="mt-1 font-mono font-semibold text-ink tabular-nums">
                    {isRunning
                      ? `${(elapsedMs / 1000).toFixed(1)}s`
                      : activeBuild.durationMs != null
                      ? `${(activeBuild.durationMs / 1000).toFixed(2)}s`
                      : "—"}
                  </div>
                </div>
                <div className="rounded-xl border border-border-subtle bg-elevated/35 p-3.5">
                  <div className="text-xs text-ink-secondary">Exit Code</div>
                  <div className="mt-1 font-mono font-semibold text-ink tabular-nums">
                    {activeBuild.exitCode ?? "—"}
                  </div>
                </div>
                <div className="rounded-xl border border-border-subtle bg-elevated/35 p-3.5">
                  <div className="text-xs text-ink-secondary">
                    Issues (Err / Warn)
                  </div>
                  <div className="mt-1 font-mono font-semibold text-ink tabular-nums">
                    {activeBuild.errorCount} / {activeBuild.warningCount}
                  </div>
                </div>
                <div className="col-span-2 rounded-xl border border-border-subtle bg-elevated/35 p-3.5">
                  <div className="text-xs text-ink-secondary">Target</div>
                  <div className="mt-1 truncate font-mono text-xs text-ink">
                    {activeBuild.targetVariant ?? "—"}
                  </div>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Live Terminal Output Viewer */}
      <CompilerTerminalViewer
        buildId={activeBuild?.id ?? null}
        logs={logs}
        isRunning={Boolean(isRunning)}
        onClearView={() => setLogs([])}
      />

      {/* Compiled QNX ELF Binary & Target Readiness */}
      {activeBuild && activeBuild.status === "SUCCESS" ? (
        <Card>
          <CardHeader>
            <div className="space-y-1">
              <div className="flex items-center gap-2.5">
                <Binary className="h-4.5 w-4.5 text-accent" />
                <CardTitle>📦 Compiled QNX ELF & Target Verification</CardTitle>
              </div>
              <CardDescription>
                Inspect generated QNX Neutrino ELF headers and shared libraries
                using SDP 8.0 readelf/size tools
              </CardDescription>
            </div>
            <Button
              variant="outline"
              size="md"
              disabled={inspectingArtifact}
              onClick={() => void handleInspectArtifact()}
            >
              <Binary className="h-4 w-4" />
              {inspectingArtifact ? "Inspecting..." : "Inspect Compiled ELF"}
            </Button>
          </CardHeader>
          <CardContent className="space-y-5 text-sm">
            {artifactError ? (
              <p className="text-error">{artifactError}</p>
            ) : !artifactReport ? (
              <p className="text-ink-secondary">
                Click <strong>Inspect Compiled ELF</strong> to verify ELF64
                machine architecture, section sizes, and QNX target runtime
                readiness.
              </p>
            ) : (
              <div className="space-y-5">
                <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
                  <div className="rounded-xl border border-border-subtle bg-elevated/35 p-4">
                    <div className="text-xs text-ink-secondary">
                      mkifs Image Tool
                    </div>
                    <div className="mt-1 font-semibold text-ink">
                      {artifactReport.mkifsAvailable
                        ? "✅ Available (QNX SDP 8.0)"
                        : "❌ Unavailable"}
                    </div>
                  </div>
                  <div className="rounded-xl border border-border-subtle bg-elevated/35 p-4">
                    <div className="text-xs text-ink-secondary">
                      mkqnximage Script
                    </div>
                    <div className="mt-1 font-semibold text-ink">
                      {artifactReport.mkqnximageAvailable
                        ? "✅ Available"
                        : "❌ Unavailable"}
                    </div>
                  </div>
                  <div className="rounded-xl border border-border-subtle bg-elevated/35 p-4">
                    <div className="text-xs text-ink-secondary">
                      QEMU Hypervisor
                    </div>
                    <div className="mt-1 font-semibold text-ink">
                      {artifactReport.qemuAvailable
                        ? "✅ Installed on Windows host"
                        : "⚠️ Not installed (install QEMU for VM boot)"}
                    </div>
                  </div>
                </div>

                {artifactReport.artifacts.length === 0 ? (
                  <p className="text-ink-secondary">
                    No compiled ELF binaries found under{" "}
                    <code className="font-mono">build/</code>.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {artifactReport.artifacts.map((art) => (
                      <div
                        key={art.relativePath}
                        className="rounded-xl border border-border-subtle bg-elevated/35 p-4 space-y-2.5"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2.5">
                          <code className="font-mono text-sm font-semibold text-ink">
                            {art.relativePath}
                          </code>
                          <div className="flex flex-wrap gap-2">
                            {art.elfClass ? (
                              <Badge tone="accent">{art.elfClass}</Badge>
                            ) : null}
                            {art.machine ? (
                              <Badge tone="success">{art.machine}</Badge>
                            ) : null}
                            <Badge tone="neutral">
                              {art.sizeBytes.toLocaleString()} bytes
                            </Badge>
                          </div>
                        </div>
                        {art.sections ? (
                          <div className="font-mono text-xs text-ink-secondary">
                            Sections: .text={art.sections.text}B · .data=
                            {art.sections.data}B · .bss={art.sections.bss}B ·
                            total={art.sections.dec}B
                          </div>
                        ) : null}
                        {art.neededLibraries.length > 0 ? (
                          <div className="font-mono text-xs text-ink-secondary">
                            NEEDED: {art.neededLibraries.join(", ")}
                          </div>
                        ) : null}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </CardContent>
        </Card>
      ) : null}

      {/* Recent Builds Strip */}
      <Card>
        <CardHeader>
          <div className="space-y-1">
            <CardTitle>🕒 Recent Build Executions</CardTitle>
            <CardDescription>
              Click any build record to load its captured stdout/stderr log
            </CardDescription>
          </div>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => void loadInitial()}
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Refresh
          </Button>
        </CardHeader>
        <CardContent>
          {recentBuilds.length === 0 ? (
            <EmptyState
              icon={Hammer}
              title="No builds executed yet"
              description="Run your first build above to persist build status, exit code, and log files."
              className="py-8"
            />
          ) : (
            <div className="overflow-x-auto rounded-xl border border-border-subtle">
              <table className="w-full min-w-[680px] border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-border-subtle bg-elevated/50 text-xs font-semibold uppercase tracking-wider text-ink-secondary">
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Project</th>
                    <th className="px-4 py-3">Target</th>
                    <th className="px-4 py-3">Exit</th>
                    <th className="px-4 py-3">Duration</th>
                    <th className="px-4 py-3 text-right">Log</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border-subtle">
                  {recentBuilds.map((b) => {
                    const selected = activeBuild?.id === b.id;
                    return (
                      <tr
                        key={b.id}
                        className={`transition-colors ${
                          selected ? "bg-accent/10" : "hover:bg-elevated/30"
                        }`}
                      >
                        <td className="px-4 py-3.5">
                          <BuildStatusBadge status={b.status} />
                        </td>
                        <td className="px-4 py-3.5 font-medium text-ink">
                          {b.projectName}
                        </td>
                        <td className="px-4 py-3.5 font-mono text-xs text-ink-secondary">
                          {b.targetVariant ?? "—"}
                        </td>
                        <td className="px-4 py-3.5 font-mono tabular-nums">
                          {b.exitCode ?? "—"}
                        </td>
                        <td className="px-4 py-3.5 font-mono tabular-nums">
                          {b.durationMs != null
                            ? `${(b.durationMs / 1000).toFixed(2)}s`
                            : "—"}
                        </td>
                        <td className="px-4 py-3.5 text-right">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => void handleInspectExistingBuild(b.id)}
                          >
                            View Output
                          </Button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
