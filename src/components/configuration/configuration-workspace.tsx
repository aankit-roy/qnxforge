"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  CheckCircle2,
  FolderGit2,
  ShieldCheck,
  SlidersHorizontal,
  XCircle,
} from "lucide-react";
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
import type { ConfigValidationReport } from "@/types/diagnostics";
import type { ProjectSummary } from "@/types/project";

export function ConfigurationWorkspace() {
  const [projects, setProjects] = useState<ProjectSummary[]>([]);
  const [selectedProjectId, setSelectedProjectId] = useState<string>("");
  const [report, setReport] = useState<ConfigValidationReport | null>(null);
  const [validating, setValidating] = useState(false);

  useEffect(() => {
    let active = true;
    fetch("/api/projects", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active || !data?.projects) return;
        const list: ProjectSummary[] = data.projects;
        setProjects(list);
        if (list.length > 0) {
          setSelectedProjectId(list[0].id);
        }
      })
      .catch(() => {
        // Keep empty state
      });
    return () => {
      active = false;
    };
  }, []);

  const handleValidate = async () => {
    if (!selectedProjectId) return;
    setValidating(true);
    try {
      const res = await fetch("/api/configuration/validate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ projectId: selectedProjectId }),
      });
      if (res.ok) {
        const data: ConfigValidationReport = await res.json();
        setReport(data);
      }
    } finally {
      setValidating(false);
    }
  };

  return (
    <div className="space-y-7">
      <section className="flex flex-col gap-4 rounded-2xl border border-border-subtle bg-surface p-6 shadow-[var(--shadow-card)] sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1.5">
          <h1 className="text-2xl font-bold tracking-tight text-ink sm:text-3xl">
            ⚙️ QNX Configuration Validator
          </h1>
          <p className="text-sm text-ink-secondary leading-relaxed">
            Inspect project Makefiles, target architectures, include/library
            directories, and QNX SDP 8.0 environment alignment without modifying
            your files.
          </p>
        </div>

        <Button
          variant="primary"
          size="md"
          disabled={!selectedProjectId || validating}
          onClick={() => void handleValidate()}
        >
          <ShieldCheck className="h-4 w-4" />
          {validating ? "Validating..." : "Run Validation"}
        </Button>
      </section>

      {projects.length === 0 ? (
        <Card>
          <CardContent className="p-6">
            <EmptyState
              icon={FolderGit2}
              title="No QNX projects registered"
              description="Register or create a QNX project first to validate its configuration."
              actions={
                <Link
                  href="/projects"
                  className="inline-flex h-10 items-center rounded-lg bg-accent px-4 text-sm font-medium text-white hover:bg-accent-hover"
                >
                  📁 Go to Projects
                </Link>
              }
            />
          </CardContent>
        </Card>
      ) : (
        <>
          <Card>
            <CardContent className="flex flex-col gap-3.5 p-5 sm:flex-row sm:items-center">
              <label className="text-sm font-semibold text-ink shrink-0">
                Project to Validate:
              </label>
              <select
                aria-label="Select project to validate"
                value={selectedProjectId}
                onChange={(e) => {
                  setSelectedProjectId(e.target.value);
                  setReport(null);
                }}
                className="h-10 flex-1 rounded-lg border border-border-subtle bg-canvas px-3.5 text-sm text-ink focus:border-accent focus:outline-none"
              >
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} ({p.targetArchitecture}) — {p.directory}
                  </option>
                ))}
              </select>
            </CardContent>
          </Card>

          {!report ? (
            <Card>
              <CardContent className="p-6">
                <EmptyState
                  icon={SlidersHorizontal}
                  title="Ready to validate configuration"
                  description="Click Run Validation to inspect Makefile references, target architecture alignment, directory accessibility, and QNX SDP 8.0 readiness."
                  actions={
                    <Button
                      variant="primary"
                      size="md"
                      disabled={validating}
                      onClick={() => void handleValidate()}
                    >
                      Run Validation Now
                    </Button>
                  }
                />
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-6">
              <div className="grid grid-cols-1 gap-5 sm:grid-cols-3">
                <Card>
                  <CardContent className="flex items-center justify-between p-5">
                    <div>
                      <div className="text-sm text-ink-secondary">
                        ✅ Passed Checks
                      </div>
                      <div className="mt-1.5 text-3xl font-bold text-success tabular-nums">
                        {report.summary.passed}
                      </div>
                    </div>
                    <CheckCircle2 className="h-6 w-6 text-success" />
                  </CardContent>
                </Card>
                <Card>
                  <CardContent className="flex items-center justify-between p-5">
                    <div>
                      <div className="text-sm text-ink-secondary">⚠️ Warnings</div>
                      <div className="mt-1.5 text-3xl font-bold text-warning tabular-nums">
                        {report.summary.warnings}
                      </div>
                    </div>
                    <AlertTriangle className="h-6 w-6 text-warning" />
                  </CardContent>
                </Card>
                <Card>
                  <CardContent className="flex items-center justify-between p-5">
                    <div>
                      <div className="text-sm text-ink-secondary">❌ Errors</div>
                      <div className="mt-1.5 text-3xl font-bold text-error tabular-nums">
                        {report.summary.errors}
                      </div>
                    </div>
                    <XCircle className="h-6 w-6 text-error" />
                  </CardContent>
                </Card>
              </div>

              <Card>
                <CardHeader>
                  <div className="space-y-1">
                    <CardTitle>🩺 Validation Findings — {report.projectName}</CardTitle>
                    <CardDescription>
                      Validated at {report.validatedAt} (read-only inspection)
                    </CardDescription>
                  </div>
                </CardHeader>
                <CardContent className="space-y-3.5">
                  {report.checks.map((check) => (
                    <div
                      key={check.id}
                      className="rounded-xl border border-border-subtle bg-elevated/35 p-4 text-sm space-y-2"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="flex items-center gap-2 font-semibold text-ink">
                          {check.status === "pass" ? (
                            <CheckCircle2 className="h-4.5 w-4.5 text-success" />
                          ) : check.status === "warn" ? (
                            <AlertTriangle className="h-4.5 w-4.5 text-warning" />
                          ) : (
                            <XCircle className="h-4.5 w-4.5 text-error" />
                          )}
                          {check.title}
                        </span>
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
                      </div>
                      <p className="text-ink-secondary leading-relaxed">
                        {check.explanation}
                      </p>
                      {check.suggestedCorrection ? (
                        <p className="rounded-lg border border-border-subtle bg-surface px-3.5 py-2.5 text-sm text-ink">
                          <strong>Suggested Correction:</strong>{" "}
                          {check.suggestedCorrection}
                        </p>
                      ) : null}
                    </div>
                  ))}
                </CardContent>
              </Card>
            </div>
          )}
        </>
      )}
    </div>
  );
}
