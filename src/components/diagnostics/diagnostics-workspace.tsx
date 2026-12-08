"use client";

import { startTransition, useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  AlertTriangle,
  Bot,
  CheckCircle2,
  Code2,
  Info,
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

  const selectedBuild =
    builds.find((b) => b.id === selectedBuildId) ?? null;

  return (
    <div className="space-y-6">
      {/* Header */}
      <section className="flex flex-col gap-4 rounded-xl border border-border-subtle bg-surface p-5 shadow-[var(--shadow-card)] lg:flex-row lg:items-center lg:justify-between">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-semibold tracking-tight text-ink">
              Diagnostics Analyzer
            </h1>
            {selectedBuild ? (
              <BuildStatusBadge status={selectedBuild.status} />
            ) : null}
          </div>
          <p className="text-xs text-ink-secondary">
            Structured compiler error parsing, source location navigation, and
            rule-based + optional AI troubleshooting.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <Button
            variant="outline"
            size="sm"
            onClick={() => void refreshBuilds()}
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Refresh Builds
          </Button>
          <Button
            variant="primary"
            size="sm"
            disabled={!selectedBuildId || loading}
            onClick={() => void handleReanalyze()}
          >
            <Stethoscope className="h-3.5 w-3.5" />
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
                  className="inline-flex h-8 items-center rounded-lg bg-accent px-3 text-xs font-medium text-white hover:bg-accent-hover"
                >
                  Open Build Center
                </Link>
              }
            />
          </CardContent>
        </Card>
      ) : (
        <>
          {/* Build Selector */}
          <Card>
            <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center">
              <label className="text-xs font-medium text-ink shrink-0">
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
                className="h-9 flex-1 rounded-lg border border-border-subtle bg-canvas px-3 font-mono text-xs text-ink focus:border-accent focus:outline-none"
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
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border-subtle px-3 text-xs font-medium text-ink hover:bg-elevated"
                >
                  <Terminal className="h-3.5 w-3.5" />
                  Raw Log
                </Link>
              ) : null}
            </CardContent>
          </Card>

          {/* Summary Metrics */}
          {report ? (
            <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <Card>
                <CardContent className="flex items-center justify-between p-4">
                  <div>
                    <div className="text-xs text-ink-secondary">
                      Total Errors
                    </div>
                    <div className="mt-1 text-2xl font-semibold tabular-nums text-error">
                      {report.totalErrors}
                    </div>
                  </div>
                  <XCircle className="h-5 w-5 text-error" />
                </CardContent>
              </Card>
              <Card>
                <CardContent className="flex items-center justify-between p-4">
                  <div>
                    <div className="text-xs text-ink-secondary">
                      Total Warnings
                    </div>
                    <div className="mt-1 text-2xl font-semibold tabular-nums text-warning">
                      {report.totalWarnings}
                    </div>
                  </div>
                  <AlertTriangle className="h-5 w-5 text-warning" />
                </CardContent>
              </Card>
              <Card>
                <CardContent className="flex items-center justify-between p-4">
                  <div>
                    <div className="text-xs text-ink-secondary">
                      Compiler Exit Code
                    </div>
                    <div className="mt-1 font-mono text-2xl font-semibold tabular-nums text-ink">
                      {report.exitCode ?? "—"}
                    </div>
                  </div>
                  <Info className="h-5 w-5 text-accent" />
                </CardContent>
              </Card>
              <Card>
                <CardContent className="flex items-center justify-between p-4">
                  <div>
                    <div className="text-xs text-ink-secondary">
                      Unparsed Raw Lines
                    </div>
                    <div className="mt-1 text-2xl font-semibold tabular-nums text-ink">
                      {report.rawUnrecognizedLines.length}
                    </div>
                  </div>
                  <Terminal className="h-5 w-5 text-ink-secondary" />
                </CardContent>
              </Card>
            </section>
          ) : null}

          {/* Suggested Next Steps */}
          {report && report.suggestedNextSteps.length > 0 ? (
            <Card>
              <CardHeader>
                <CardTitle>Diagnostics Summary & Suggested Next Steps</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2 text-xs">
                {report.suggestedNextSteps.map((step) => (
                  <div
                    key={step}
                    className="flex items-start gap-2 rounded-lg border border-border-subtle bg-elevated/35 px-3.5 py-2 text-ink"
                  >
                    <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-accent" />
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
                  <div className="space-y-0.5">
                    <CardTitle>Parsed Diagnostics</CardTitle>
                    <CardDescription>
                      Click any finding to inspect source location & root cause
                    </CardDescription>
                  </div>
                </CardHeader>
                <CardContent className="space-y-3">
                  <div className="flex flex-wrap gap-2">
                    <select
                      aria-label="Filter by severity"
                      value={severityFilter}
                      onChange={(e) => setSeverityFilter(e.target.value)}
                      className="h-8 rounded-md border border-border-subtle bg-canvas px-2 text-xs text-ink"
                    >
                      <option value="all">All Severities</option>
                      <option value="error">Errors</option>
                      <option value="warning">Warnings</option>
                      <option value="note">Notes</option>
                    </select>
                    <select
                      aria-label="Filter by category"
                      value={categoryFilter}
                      onChange={(e) => setCategoryFilter(e.target.value)}
                      className="h-8 flex-1 rounded-md border border-border-subtle bg-canvas px-2 text-xs text-ink"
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
                      className="py-6"
                    />
                  ) : (
                    <ul className="max-h-[540px] space-y-2 overflow-y-auto pr-1">
                      {filteredDiagnostics.map((d, idx) => {
                        const active =
                          selectedDiag?.id === d.id &&
                          selectedDiag?.rawLine === d.rawLine;
                        return (
                          <li key={d.id ?? `${idx}-${d.rawLine}`}>
                            <button
                              type="button"
                              onClick={() => setSelectedDiag(d)}
                              className={`w-full rounded-lg border p-3 text-left text-xs transition-colors cursor-pointer ${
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
                                  {d.severity}
                                </Badge>
                                <span className="text-[11px] font-medium text-ink-secondary">
                                  {d.category}
                                </span>
                              </div>
                              <p className="mt-1.5 font-medium text-ink break-words">
                                {d.message}
                              </p>
                              {d.filePath ? (
                                <p className="mt-1 font-mono text-[11px] text-ink-secondary">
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
                    <div className="flex items-center gap-2">
                      <Sparkles className="h-4 w-4 text-accent" />
                      <CardTitle>Diagnostic Explanation</CardTitle>
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-4 text-xs">
                    {!selectedDiag ? (
                      <EmptyState
                        icon={AlertCircle}
                        title="Select a diagnostic"
                        description="Choose an error or warning on the left to view confirmed compiler findings, rule-based QNX analysis, and optional AI guidance."
                        className="py-6"
                      />
                    ) : explaining ? (
                      <p className="text-ink-secondary">
                        Analyzing diagnostic details...
                      </p>
                    ) : explanation ? (
                      <>
                        <div className="rounded-lg border border-border-subtle bg-elevated/35 p-3.5 space-y-1.5">
                          <div className="flex items-center gap-2 font-semibold text-ink">
                            <Terminal className="h-3.5 w-3.5 text-error" />
                            1. Confirmed Compiler Finding
                          </div>
                          <p className="font-mono text-ink">
                            {explanation.confirmedFindings.message}
                          </p>
                          <p className="text-[11px] text-ink-secondary">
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

                        <div className="rounded-lg border border-border-subtle bg-elevated/35 p-3.5 space-y-2">
                          <div className="flex items-center gap-2 font-semibold text-ink">
                            <ShieldCheck className="h-3.5 w-3.5 text-accent" />
                            2. Rule-Based QNX Analysis
                          </div>
                          <p className="text-ink">
                            <strong>Meaning:</strong>{" "}
                            {explanation.ruleBasedAnalysis.meaning}
                          </p>
                          <p className="text-ink-secondary">
                            <strong>Possible Root Cause:</strong>{" "}
                            {explanation.ruleBasedAnalysis.possibleRootCause}
                          </p>
                          <ul className="list-disc space-y-1 pl-5 text-ink-secondary">
                            {explanation.ruleBasedAnalysis.troubleshootingSteps.map(
                              (s) => (
                                <li key={s}>{s}</li>
                              )
                            )}
                          </ul>
                        </div>

                        <div className="rounded-lg border border-border-subtle bg-elevated/35 p-3.5 space-y-2">
                          <div className="flex items-center justify-between gap-2">
                            <span className="flex items-center gap-2 font-semibold text-ink">
                              <Bot className="h-3.5 w-3.5 text-accent-secondary" />
                              3. AI-Generated Suggestions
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
                          <p className="text-ink">
                            {explanation.aiSuggestion.summary}
                          </p>
                          {explanation.aiSuggestion.rootCause ? (
                            <p className="text-ink-secondary">
                              <strong>AI Root Cause:</strong>{" "}
                              {explanation.aiSuggestion.rootCause}
                            </p>
                          ) : null}
                          {explanation.aiSuggestion.exampleCorrection ? (
                            <pre className="overflow-x-auto rounded bg-terminal p-2.5 font-mono text-[11px] text-slate-100">
                              {explanation.aiSuggestion.exampleCorrection}
                            </pre>
                          ) : null}
                          <p className="text-[11px] text-ink-muted">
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
                      <div className="flex items-center gap-2">
                        <Code2 className="h-4 w-4 text-accent" />
                        <CardTitle>
                          Source Location: {sourcePreview.filePath}
                          {selectedDiag?.line ? `:${selectedDiag.line}` : ""}
                        </CardTitle>
                      </div>
                    </CardHeader>
                    <CardContent>
                      <MonacoCodeViewer
                        filePath={sourcePreview.filePath}
                        content={sourcePreview.content}
                        height="320px"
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
                <CardTitle>Raw Unrecognized Compiler Output</CardTitle>
                <CardDescription>
                  Stderr lines preserved verbatim when not matched by structured
                  rules
                </CardDescription>
              </CardHeader>
              <CardContent>
                <pre className="max-h-60 overflow-auto rounded-lg border border-border-subtle bg-terminal p-3 font-mono text-xs text-slate-200">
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
