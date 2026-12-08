"use client";

import { startTransition, useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  AlertTriangle,
  Bot,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Code2,
  Info,
  Layers,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Stethoscope,
  Terminal,
  XCircle,
} from "lucide-react";
import { BuildStatusBadge } from "@/components/builds/build-status-badge";
import { MonacoCodeViewer } from "@/components/projects/monaco-code-viewer";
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
import type { BuildRecordSummary } from "@/types/build";
import type {
  DiagnosticAnalysisReport,
  DiagnosticExplanationResult,
  ParsedDiagnosticItem,
} from "@/types/diagnostics";

export function DiagnosticsWorkspace() {
  const [builds, setBuilds] = useState<BuildRecordSummary[]>([]);
  const [selectedBuildId, setSelectedBuildId] = useState<string>("");
  const [report, setReport] = useState<DiagnosticAnalysisReport | null>(null);
  const [loading, setLoading] = useState(false);

  const [severityFilter, setSeverityFilter] = useState<string>("all");
  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [groupRepeated, setGroupRepeated] = useState<boolean>(true);
  const [expandedGroups, setExpandedGroups] = useState<Record<string, boolean>>(
    {}
  );

  const [selectedDiag, setSelectedDiag] =
    useState<ParsedDiagnosticItem | null>(null);
  const [sourcePreview, setSourcePreview] = useState<{
    filePath: string;
    content: string;
  } | null>(null);
  const [explanation, setExplanation] =
    useState<DiagnosticExplanationResult | null>(null);
  const [explaining, setExplaining] = useState(false);

  const loadBuildDiagnostics = useCallback(async (buildId: string) => {
    setLoading(true);
    setSelectedDiag(null);
    setSourcePreview(null);
    setExplanation(null);
    try {
      const res = await fetch(
        `/api/diagnostics/${encodeURIComponent(buildId)}`,
        { cache: "no-store" }
      );
      if (res.ok) {
        const data: DiagnosticAnalysisReport = await res.json();
        setReport(data);
        if (data.diagnostics.length > 0) {
          setSelectedDiag(data.diagnostics[0]);
        }
      }
    } finally {
      setLoading(false);
    }
  }, []);

  const refreshBuilds = useCallback(async () => {
    const res = await fetch("/api/builds?limit=30", { cache: "no-store" });
    if (res.ok) {
      const data = await res.json();
      const list: BuildRecordSummary[] = data.builds ?? [];
      setBuilds(list);
      if (list.length > 0 && !selectedBuildId) {
        const preferred =
          list.find((b) => b.status === "FAILED" || b.errorCount > 0) ?? list[0];
        setSelectedBuildId(preferred.id);
        void loadBuildDiagnostics(preferred.id);
      }
    }
  }, [loadBuildDiagnostics, selectedBuildId]);

  useEffect(() => {
    let active = true;
    fetch("/api/builds?limit=30", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active || !data?.builds) return;
        const list: BuildRecordSummary[] = data.builds;
        setBuilds(list);
        if (list.length > 0) {
          const preferred =
            list.find((b) => b.status === "FAILED" || b.errorCount > 0) ??
            list[0];
          setSelectedBuildId(preferred.id);
          void loadBuildDiagnostics(preferred.id);
        }
      })
      .catch(() => {
        // Keep empty state
      });
    return () => {
      active = false;
    };
  }, [loadBuildDiagnostics]);

  // Load source file & explanation when diagnostic selection changes
  useEffect(() => {
    if (!selectedDiag) {
      return;
    }
    let active = true;

    if (selectedDiag.filePath && selectedBuildId) {
      fetch(
        `/api/diagnostics/${encodeURIComponent(selectedBuildId)}/source?file=${encodeURIComponent(selectedDiag.filePath)}`,
        { cache: "no-store" }
      )
        .then((res) => (res.ok ? res.json() : null))
        .then((data) => {
          if (active) {
            setSourcePreview(data ?? null);
          }
        })
        .catch(() => {
          if (active) setSourcePreview(null);
        });
    } else {
      startTransition(() => setSourcePreview(null));
    }

    if (selectedDiag.id) {
      startTransition(() => setExplaining(true));
      fetch("/api/diagnostics/explain", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ diagnosticId: selectedDiag.id }),
      })
        .then((res) => (res.ok ? res.json() : null))
        .then((data: DiagnosticExplanationResult | null) => {
          if (active) setExplanation(data);
        })
        .finally(() => {
          if (active) setExplaining(false);
        });
    }

    return () => {
      active = false;
    };
  }, [selectedDiag, selectedBuildId]);

  const handleReanalyze = async () => {
    if (!selectedBuildId) return;
    setLoading(true);
    try {
      const res = await fetch("/api/diagnostics/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ buildId: selectedBuildId }),
      });
      if (res.ok) {
        const data: DiagnosticAnalysisReport = await res.json();
        setReport(data);
        setSelectedDiag(data.diagnostics[0] ?? null);
      }
    } finally {
      setLoading(false);
    }
  };

  const categories = useMemo(() => {
    if (!report) return [];
    return Array.from(new Set(report.diagnostics.map((d) => d.category)));
  }, [report]);

  const filteredDiagnostics = useMemo(() => {
    if (!report) return [];
    return report.diagnostics.filter((d) => {
      if (severityFilter !== "all" && d.severity !== severityFilter) {
        return false;
      }
      if (categoryFilter !== "all" && d.category !== categoryFilter) {
        return false;
      }
      return true;
    });
  }, [report, severityFilter, categoryFilter]);

  const groupedDiagnostics = useMemo(() => {
    const map = new Map<
      string,
      { key: string; primary: ParsedDiagnosticItem; items: ParsedDiagnosticItem[] }
    >();
    for (const item of filteredDiagnostics) {
      const normalizedFile = (item.filePath ?? "").replace(/\\/g, "/");
      const key = `${item.severity}::${item.category}::${item.message}::${normalizedFile}`;
      const existing = map.get(key);
      if (existing) {
        existing.items.push(item);
      } else {
        map.set(key, { key, primary: item, items: [item] });
      }
    }
    return Array.from(map.values());
  }, [filteredDiagnostics]);

  const toggleGroupExpand = (key: string) => {
    setExpandedGroups((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const selectedBuild =
    builds.find((b) => b.id === selectedBuildId) ?? null;

  return (
    <div className="space-y-7">
      {/* Header */}
      <section className="flex flex-col gap-5 rounded-2xl border border-border-subtle bg-surface p-6 shadow-[var(--shadow-card)] lg:flex-row lg:items-center lg:justify-between">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-2xl font-bold tracking-tight text-ink sm:text-3xl">
              🩺 Diagnostics Analyzer
            </h1>
            {selectedBuild ? (
              <BuildStatusBadge status={selectedBuild.status} />
            ) : null}
          </div>
          <p className="text-sm text-ink-secondary leading-relaxed">
            Structured compiler error parsing, smart repeated-error grouping,
            source location navigation, and rule-based + optional AI
            troubleshooting.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <Button
            variant="outline"
            size="md"
            onClick={() => void refreshBuilds()}
          >
            <RefreshCw className="h-4 w-4" />
            Refresh Builds
          </Button>
          <Button
            variant="primary"
            size="md"
            disabled={!selectedBuildId || loading}
            onClick={() => void handleReanalyze()}
          >
            <Stethoscope className="h-4 w-4" />
            Re-analyze Output
          </Button>
        </div>
      </section>

      {builds.length === 0 ? (
        <Card>
          <CardContent className="p-6">
            <EmptyState
              icon={Stethoscope}
              title="No build logs available to analyze"
              description="Run a build in Build Center to capture real qcc / make compiler output and inspect structured diagnostics."
              actions={
                <Link
                  href="/build-center"
                  className="inline-flex h-10 items-center rounded-lg bg-accent px-4 text-sm font-medium text-white hover:bg-accent-hover"
                >
                  ⚡ Open Build Center
                </Link>
              }
            />
          </CardContent>
        </Card>
      ) : (
        <>
          {/* Build Selector */}
          <Card>
            <CardContent className="flex flex-col gap-3.5 p-5 sm:flex-row sm:items-center">
              <label className="text-sm font-semibold text-ink shrink-0">
                Analyzed Build:
              </label>
              <select
                aria-label="Select build to analyze"
                value={selectedBuildId}
                onChange={(e) => {
                  const id = e.target.value;
                  setSelectedBuildId(id);
                  void loadBuildDiagnostics(id);
                }}
                className="h-10 flex-1 rounded-lg border border-border-subtle bg-canvas px-3.5 font-mono text-sm text-ink focus:border-accent focus:outline-none"
              >
                {builds.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.projectName} · {b.status} · {b.errorCount} err /{" "}
                    {b.warningCount} warn · {b.startedAt}
                  </option>
                ))}
              </select>
              {selectedBuildId ? (
                <Link
                  href="/terminal"
                  className="inline-flex h-10 items-center gap-2 rounded-lg border border-border-subtle px-4 text-sm font-medium text-ink hover:bg-elevated transition-colors"
                >
                  <Terminal className="h-4 w-4" />
                  Raw Log
                </Link>
              ) : null}
            </CardContent>
          </Card>

          {/* Summary Metrics */}
          {report ? (
            <section className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-4">
              <Card>
                <CardContent className="flex items-center justify-between p-5">
                  <div>
                    <div className="text-sm text-ink-secondary">
                      ❌ Total Errors
                    </div>
                    <div className="mt-1.5 text-3xl font-bold tabular-nums text-error">
                      {report.totalErrors}
                    </div>
                  </div>
                  <XCircle className="h-6 w-6 text-error" />
                </CardContent>
              </Card>
              <Card>
                <CardContent className="flex items-center justify-between p-5">
                  <div>
                    <div className="text-sm text-ink-secondary">
                      ⚠️ Total Warnings
                    </div>
                    <div className="mt-1.5 text-3xl font-bold tabular-nums text-warning">
                      {report.totalWarnings}
                    </div>
                  </div>
                  <AlertTriangle className="h-6 w-6 text-warning" />
                </CardContent>
              </Card>
              <Card>
                <CardContent className="flex items-center justify-between p-5">
                  <div>
                    <div className="text-sm text-ink-secondary">
                      🔢 Compiler Exit Code
                    </div>
                    <div className="mt-1.5 font-mono text-3xl font-bold tabular-nums text-ink">
                      {report.exitCode ?? "—"}
                    </div>
                  </div>
                  <Info className="h-6 w-6 text-accent" />
                </CardContent>
              </Card>
              <Card>
                <CardContent className="flex items-center justify-between p-5">
                  <div>
                    <div className="text-sm text-ink-secondary">
                      📜 Unparsed Raw Lines
                    </div>
                    <div className="mt-1.5 text-3xl font-bold tabular-nums text-ink">
                      {report.rawUnrecognizedLines.length}
                    </div>
                  </div>
                  <Terminal className="h-6 w-6 text-ink-secondary" />
                </CardContent>
              </Card>
            </section>
          ) : null}

          {/* Suggested Next Steps */}
          {report && report.suggestedNextSteps.length > 0 ? (
            <Card>
              <CardHeader>
                <CardTitle>🧭 Diagnostics Summary & Suggested Next Steps</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2.5 text-sm">
                {report.suggestedNextSteps.map((step) => (
                  <div
                    key={step}
                    className="flex items-start gap-2.5 rounded-xl border border-border-subtle bg-elevated/35 px-4 py-3 text-ink"
                  >
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
                    <span>{step}</span>
                  </div>
                ))}
              </CardContent>
            </Card>
          ) : null}

          {/* Diagnostics List + Source & Explanation Inspector */}
          {report ? (
            <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
              <Card className="xl:col-span-5">
                <CardHeader>
                  <div className="space-y-1">
                    <CardTitle>🔍 Parsed Diagnostics</CardTitle>
                    <CardDescription>
                      Click any finding to inspect source location & root cause
                    </CardDescription>
                  </div>
                  <Button
                    type="button"
                    variant={groupRepeated ? "secondary" : "outline"}
                    size="sm"
                    onClick={() => setGroupRepeated((prev) => !prev)}
                    aria-pressed={groupRepeated}
                  >
                    <Layers className="h-3.5 w-3.5" />
                    {groupRepeated
                      ? `Grouped (${groupedDiagnostics.length})`
                      : `All (${filteredDiagnostics.length})`}
                  </Button>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="flex flex-wrap gap-2.5">
                    <select
                      aria-label="Filter by severity"
                      value={severityFilter}
                      onChange={(e) => setSeverityFilter(e.target.value)}
                      className="h-9.5 rounded-lg border border-border-subtle bg-canvas px-3 text-sm text-ink focus:border-accent focus:outline-none"
                    >
                      <option value="all">All Severities</option>
                      <option value="error">❌ Errors</option>
                      <option value="warning">⚠️ Warnings</option>
                      <option value="note">ℹ️ Notes</option>
                    </select>
                    <select
                      aria-label="Filter by category"
                      value={categoryFilter}
                      onChange={(e) => setCategoryFilter(e.target.value)}
                      className="h-9.5 flex-1 rounded-lg border border-border-subtle bg-canvas px-3 text-sm text-ink focus:border-accent focus:outline-none"
                    >
                      <option value="all">All Categories</option>
                      {categories.map((cat) => (
                        <option key={cat} value={cat}>
                          {cat}
                        </option>
                      ))}
                    </select>
                  </div>

                  {filteredDiagnostics.length === 0 ? (
                    <EmptyState
                      icon={CheckCircle2}
                      title="No structured compiler diagnostics"
                      description={
                        report.exitCode === 0
                          ? "This build succeeded with zero parsed compiler errors or warnings."
                          : "No structured GCC/qcc lines matched. Check Raw Unrecognized Output below."
                      }
                      className="py-8"
                    />
                  ) : groupRepeated ? (
                    <ul className="max-h-[580px] space-y-2.5 overflow-y-auto pr-1">
                      {groupedDiagnostics.map((group) => {
                        const d = group.primary;
                        const count = group.items.length;
                        const isExpanded = Boolean(expandedGroups[group.key]);
                        const groupSelected = group.items.some(
                          (item) =>
                            selectedDiag?.id === item.id &&
                            selectedDiag?.rawLine === item.rawLine
                        );
                        const severityTone =
                          d.severity === "error"
                            ? "error"
                            : d.severity === "warning"
                            ? "warning"
                            : "neutral";
                        const severityEmoji =
                          d.severity === "error"
                            ? "❌"
                            : d.severity === "warning"
                            ? "⚠️"
                            : "ℹ️";

                        return (
                          <li key={group.key} className="space-y-1.5">
                            <div
                              className={`rounded-xl border transition-colors ${
                                groupSelected
                                  ? "border-accent bg-accent/10"
                                  : "border-border-subtle bg-elevated/35 hover:border-border-strong"
                              }`}
                            >
                              <button
                                type="button"
                                onClick={() => setSelectedDiag(d)}
                                className="w-full p-3.5 text-left text-sm cursor-pointer"
                              >
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                  <div className="flex items-center gap-2">
                                    <Badge tone={severityTone}>
                                      {severityEmoji} {d.severity}
                                    </Badge>
                                    {count > 1 ? (
                                      <Badge tone="accent" className="tabular-nums">
                                        ×{count}
                                      </Badge>
                                    ) : null}
                                  </div>
                                  <span className="text-xs font-medium text-ink-secondary">
                                    {d.category}
                                  </span>
                                </div>
                                <p className="mt-2 font-medium text-ink break-words">
                                  {d.message}
                                </p>
                                {d.filePath ? (
                                  <p className="mt-1 font-mono text-xs text-ink-secondary break-all">
                                    {d.filePath}
                                    {d.line ? `:${d.line}` : ""}
                                    {d.column ? `:${d.column}` : ""}
                                  </p>
                                ) : null}
                              </button>

                              {count > 1 ? (
                                <div className="border-t border-border-subtle/70 px-3.5 py-2">
                                  <button
                                    type="button"
                                    onClick={() => toggleGroupExpand(group.key)}
                                    className="inline-flex items-center gap-1.5 text-xs font-medium text-accent hover:underline cursor-pointer"
                                  >
                                    {isExpanded ? (
                                      <ChevronDown className="h-3.5 w-3.5" />
                                    ) : (
                                      <ChevronRight className="h-3.5 w-3.5" />
                                    )}
                                    {isExpanded
                                      ? "Hide individual locations"
                                      : `Show all ${count} locations`}
                                  </button>

                                  {isExpanded ? (
                                    <ul className="mt-2 max-h-44 space-y-1 overflow-y-auto pr-1">
                                      {group.items.map((occ, occIdx) => {
                                        const occActive =
                                          selectedDiag?.id === occ.id &&
                                          selectedDiag?.rawLine === occ.rawLine;
                                        return (
                                          <li
                                            key={
                                              occ.id ?? `${occIdx}-${occ.rawLine}`
                                            }
                                          >
                                            <button
                                              type="button"
                                              onClick={() => setSelectedDiag(occ)}
                                              className={`w-full rounded-lg px-2.5 py-1.5 text-left font-mono text-xs transition-colors cursor-pointer ${
                                                occActive
                                                  ? "bg-accent/20 text-ink font-semibold"
                                                  : "text-ink-secondary hover:bg-surface hover:text-ink"
                                              }`}
                                            >
                                              {occ.filePath ?? "Line"}
                                              {occ.line ? `:${occ.line}` : ""}
                                              {occ.column ? `:${occ.column}` : ""}
                                            </button>
                                          </li>
                                        );
                                      })}
                                    </ul>
                                  ) : null}
                                </div>
                              ) : null}
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  ) : (
                    <ul className="max-h-[580px] space-y-2.5 overflow-y-auto pr-1">
                      {filteredDiagnostics.map((d, idx) => {
                        const active =
                          selectedDiag?.id === d.id &&
                          selectedDiag?.rawLine === d.rawLine;
                        const severityEmoji =
                          d.severity === "error"
                            ? "❌"
                            : d.severity === "warning"
                            ? "⚠️"
                            : "ℹ️";
                        return (
                          <li key={d.id ?? `${idx}-${d.rawLine}`}>
                            <button
                              type="button"
                              onClick={() => setSelectedDiag(d)}
                              className={`w-full rounded-xl border p-3.5 text-left text-sm transition-colors cursor-pointer ${
                                active
                                  ? "border-accent bg-accent/10"
                                  : "border-border-subtle bg-elevated/35 hover:border-border-strong"
                              }`}
                            >
                              <div className="flex items-center justify-between gap-2">
                                <Badge
                                  tone={
                                    d.severity === "error"
                                      ? "error"
                                      : d.severity === "warning"
                                      ? "warning"
                                      : "neutral"
                                  }
                                >
                                  {severityEmoji} {d.severity}
                                </Badge>
                                <span className="text-xs font-medium text-ink-secondary">
                                  {d.category}
                                </span>
                              </div>
                              <p className="mt-2 font-medium text-ink break-words">
                                {d.message}
                              </p>
                              {d.filePath ? (
                                <p className="mt-1 font-mono text-xs text-ink-secondary break-all">
                                  {d.filePath}
                                  {d.line ? `:${d.line}` : ""}
                                  {d.column ? `:${d.column}` : ""}
                                </p>
                              ) : null}
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </CardContent>
              </Card>

              <div className="space-y-6 xl:col-span-7">
                {/* 3-Tier Explanation */}
                <Card>
                  <CardHeader>
                    <div className="flex items-center gap-2.5">
                      <Sparkles className="h-4.5 w-4.5 text-accent" />
                      <CardTitle>💡 Diagnostic Explanation</CardTitle>
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-4 text-sm">
                    {!selectedDiag ? (
                      <EmptyState
                        icon={AlertCircle}
                        title="Select a diagnostic"
                        description="Choose an error or warning on the left to view confirmed compiler findings, rule-based QNX analysis, and optional AI guidance."
                        className="py-8"
                      />
                    ) : explaining ? (
                      <p className="text-ink-secondary">
                        Analyzing diagnostic details...
                      </p>
                    ) : explanation ? (
                      <>
                        <div className="rounded-xl border border-border-subtle bg-elevated/35 p-4 space-y-2">
                          <div className="flex items-center gap-2 font-semibold text-ink">
                            <Terminal className="h-4 w-4 text-error" />
                            1. Confirmed Compiler Finding
                          </div>
                          <p className="font-mono text-sm text-ink break-words">
                            {explanation.confirmedFindings.message}
                          </p>
                          <p className="text-xs text-ink-secondary">
                            Category: {explanation.confirmedFindings.category} ·
                            Location:{" "}
                            {explanation.confirmedFindings.filePath ?? "N/A"}
                            {explanation.confirmedFindings.line
                              ? `:${explanation.confirmedFindings.line}`
                              : ""}{" "}
                            · Exit Code:{" "}
                            {explanation.confirmedFindings.exitCode ?? "—"}
                          </p>
                        </div>

                        <div className="rounded-xl border border-border-subtle bg-elevated/35 p-4 space-y-2.5">
                          <div className="flex items-center gap-2 font-semibold text-ink">
                            <ShieldCheck className="h-4 w-4 text-accent" />
                            2. Rule-Based QNX Analysis
                          </div>
                          <p className="text-ink leading-relaxed">
                            <strong>Meaning:</strong>{" "}
                            {explanation.ruleBasedAnalysis.meaning}
                          </p>
                          <p className="text-ink-secondary leading-relaxed">
                            <strong>Possible Root Cause:</strong>{" "}
                            {explanation.ruleBasedAnalysis.possibleRootCause}
                          </p>
                          <ul className="list-disc space-y-1.5 pl-5 text-ink-secondary">
                            {explanation.ruleBasedAnalysis.troubleshootingSteps.map(
                              (s) => (
                                <li key={s}>{s}</li>
                              )
                            )}
                          </ul>
                        </div>

                        <div className="rounded-xl border border-border-subtle bg-elevated/35 p-4 space-y-2.5">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="flex items-center gap-2 font-semibold text-ink">
                              <Bot className="h-4 w-4 text-accent-secondary" />
                              3. 🤖 AI-Generated Suggestions
                            </span>
                            <Badge
                              tone={
                                explanation.aiSuggestion.configured
                                  ? "accent"
                                  : "neutral"
                              }
                            >
                              {explanation.aiSuggestion.configured
                                ? explanation.aiSuggestion.provider
                                : "Not Configured"}
                            </Badge>
                          </div>
                          <p className="text-ink leading-relaxed">
                            {explanation.aiSuggestion.summary}
                          </p>
                          {explanation.aiSuggestion.rootCause ? (
                            <p className="text-ink-secondary">
                              <strong>AI Root Cause:</strong>{" "}
                              {explanation.aiSuggestion.rootCause}
                            </p>
                          ) : null}
                          {explanation.aiSuggestion.exampleCorrection ? (
                            <pre className="overflow-x-auto rounded-lg bg-terminal p-3 font-mono text-xs text-slate-100">
                              {explanation.aiSuggestion.exampleCorrection}
                            </pre>
                          ) : null}
                          <p className="text-xs text-ink-muted">
                            {explanation.aiSuggestion.note}
                          </p>
                        </div>
                      </>
                    ) : null}
                  </CardContent>
                </Card>

                {/* Source Location Viewer */}
                {sourcePreview ? (
                  <Card>
                    <CardHeader>
                      <div className="flex items-center gap-2.5">
                        <Code2 className="h-4.5 w-4.5 text-accent" />
                        <CardTitle>
                          📄 Source Location: {sourcePreview.filePath}
                          {selectedDiag?.line ? `:${selectedDiag.line}` : ""}
                        </CardTitle>
                      </div>
                    </CardHeader>
                    <CardContent>
                      <MonacoCodeViewer
                        filePath={sourcePreview.filePath}
                        content={sourcePreview.content}
                        height="380px"
                        highlightLine={selectedDiag?.line ?? null}
                      />
                    </CardContent>
                  </Card>
                ) : null}
              </div>
            </div>
          ) : null}

          {/* Raw Unrecognized Output */}
          {report && report.rawUnrecognizedLines.length > 0 ? (
            <Card>
              <CardHeader>
                <CardTitle>📜 Raw Unrecognized Compiler Output</CardTitle>
                <CardDescription>
                  Stderr lines preserved verbatim when not matched by structured
                  rules
                </CardDescription>
              </CardHeader>
              <CardContent>
                <pre className="max-h-72 overflow-auto rounded-xl border border-border-subtle bg-terminal p-4 font-mono text-[13px] leading-6 text-slate-200">
                  {report.rawUnrecognizedLines.join("\n")}
                </pre>
              </CardContent>
            </Card>
          ) : null}
        </>
      )}
    </div>
  );
}
