"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  ChevronLeft,
  ChevronRight,
  Download,
  Eye,
  History,
  Search,
  Stethoscope,
  Terminal,
} from "lucide-react";
import { BuildStatusBadge } from "@/components/builds/build-status-badge";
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
import type { ProjectSummary } from "@/types/project";

interface HistoryBuildRow {
  id: string;
  projectId: string;
  projectName: string;
  projectDirectory: string;
  targetArchitecture: string;
  configurationSnapshot: string;
  status: string;
  buildProfile: string;
  targetVariant: string | null;
  commandSummary: string | null;
  startedAt: string;
  completedAt: string | null;
  durationMs: number | null;
  exitCode: number | null;
  errorCount: number;
  warningCount: number;
  diagnostics: {
    id: string;
    severity: string;
    category: string;
    message: string;
    filePath: string | null;
    line: number | null;
  }[];
}

interface HistoryResponse {
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
  builds: HistoryBuildRow[];
}

export function HistoryWorkspace() {
  const [projects, setProjects] = useState<ProjectSummary[]>([]);
  const [history, setHistory] = useState<HistoryResponse>({
    total: 0,
    page: 1,
    pageSize: 15,
    totalPages: 1,
    builds: [],
  });
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState("");
  const [projectId, setProjectId] = useState("");
  const [status, setStatus] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [sort, setSort] = useState<"newest" | "duration">("newest");
  const [page, setPage] = useState(1);

  const [detailBuild, setDetailBuild] = useState<HistoryBuildRow | null>(null);

  const fetchHistory = useCallback(async (params: {
    search: string;
    projectId: string;
    status: string;
    dateFrom: string;
    dateTo: string;
    sort: string;
    page: number;
  }) => {
    const qs = new URLSearchParams();
    if (params.search.trim()) qs.set("search", params.search.trim());
    if (params.projectId) qs.set("projectId", params.projectId);
    if (params.status) qs.set("status", params.status);
    if (params.dateFrom) qs.set("dateFrom", params.dateFrom);
    if (params.dateTo) qs.set("dateTo", params.dateTo);
    qs.set("sort", params.sort);
    qs.set("page", String(params.page));

    const res = await fetch(`/api/history?${qs.toString()}`, {
      cache: "no-store",
    });
    if (res.ok) {
      const data: HistoryResponse = await res.json();
      setHistory(data);
    }
  }, []);

  useEffect(() => {
    let active = true;
    Promise.all([
      fetch("/api/projects", { cache: "no-store" }).then((r) =>
        r.ok ? r.json() : null
      ),
      fetch(`/api/history?page=${page}&sort=${sort}`, {
        cache: "no-store",
      }).then((r) => (r.ok ? r.json() : null)),
    ])
      .then(([pData, hData]) => {
        if (!active) return;
        if (pData?.projects) setProjects(pData.projects);
        if (hData) setHistory(hData);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [page, sort]);

  const applyFilters = async (nextPage = 1) => {
    setLoading(true);
    setPage(nextPage);
    try {
      await fetchHistory({
        search,
        projectId,
        status,
        dateFrom,
        dateTo,
        sort,
        page: nextPage,
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-7">
      <section className="flex flex-col gap-4 rounded-2xl border border-border-subtle bg-surface p-6 shadow-[var(--shadow-card)] sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-2xl font-bold tracking-tight text-ink sm:text-3xl">
              🕒 Build History
            </h1>
            <Badge tone="neutral" className="tabular-nums">
              {history.total} total
            </Badge>
          </div>
          <p className="text-sm text-ink-secondary leading-relaxed">
            Search, filter, and inspect persisted SQLite build executions and
            configuration snapshots.
          </p>
        </div>

        <Link
          href="/build-center"
          className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-lg bg-accent px-4 text-sm font-medium text-white hover:bg-accent-hover transition-colors"
        >
          ⚡ New Build
        </Link>
      </section>

      {/* Filters */}
      <Card>
        <CardContent className="grid grid-cols-1 gap-3 p-5 sm:grid-cols-2 lg:grid-cols-6">
          <div className="relative lg:col-span-2">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search build ID, project, or target..."
              className="h-10 w-full rounded-lg border border-border-subtle bg-canvas pl-10 pr-3.5 text-sm text-ink focus:border-accent focus:outline-none"
            />
          </div>

          <select
            aria-label="Filter by project"
            value={projectId}
            onChange={(e) => setProjectId(e.target.value)}
            className="h-10 rounded-lg border border-border-subtle bg-canvas px-3 text-sm text-ink focus:border-accent focus:outline-none"
          >
            <option value="">All Projects</option>
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by build status"
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            className="h-10 rounded-lg border border-border-subtle bg-canvas px-3 text-sm text-ink focus:border-accent focus:outline-none"
          >
            <option value="">All Statuses</option>
            <option value="SUCCESS">✅ Successful</option>
            <option value="FAILED">❌ Failed</option>
            <option value="CANCELLED">⏹️ Cancelled</option>
            <option value="TIMED_OUT">⏱️ Timed Out</option>
            <option value="RUNNING">⚡ Running</option>
          </select>

          <input
            type="date"
            aria-label="From date"
            value={dateFrom}
            onChange={(e) => setDateFrom(e.target.value)}
            className="h-10 rounded-lg border border-border-subtle bg-canvas px-3 text-sm text-ink focus:border-accent focus:outline-none"
          />

          <div className="flex gap-2">
            <input
              type="date"
              aria-label="To date"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
              className="h-10 flex-1 rounded-lg border border-border-subtle bg-canvas px-3 text-sm text-ink focus:border-accent focus:outline-none"
            />
            <Button
              variant="primary"
              size="md"
              onClick={() => void applyFilters(1)}
            >
              Filter
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Table */}
      <Card>
        <CardHeader>
          <div className="space-y-1">
            <CardTitle>📋 Recorded Builds</CardTitle>
            <CardDescription>
              Page {history.page} of {history.totalPages}
            </CardDescription>
          </div>
          <select
            aria-label="Sort builds"
            value={sort}
            onChange={(e) => setSort(e.target.value as "newest" | "duration")}
            className="h-9.5 rounded-lg border border-border-subtle bg-canvas px-3 text-sm text-ink focus:border-accent focus:outline-none"
          >
            <option value="newest">Newest First</option>
            <option value="duration">Longest Duration</option>
          </select>
        </CardHeader>
        <CardContent className="p-0">
          {loading ? (
            <div className="p-6 text-sm text-ink-secondary">
              Loading build history...
            </div>
          ) : history.builds.length === 0 ? (
            <div className="p-6">
              <EmptyState
                icon={History}
                title="No matching build records"
                description="Run a build in Build Center or broaden your search filters."
              />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[780px] border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-border-subtle bg-elevated/50 text-xs font-semibold uppercase tracking-wider text-ink-secondary">
                    <th className="px-5 py-3">Status</th>
                    <th className="px-5 py-3">Project</th>
                    <th className="px-5 py-3">Profile / Target</th>
                    <th className="px-5 py-3">Issues</th>
                    <th className="px-5 py-3">Duration</th>
                    <th className="px-5 py-3">Timestamp</th>
                    <th className="px-5 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border-subtle">
                  {history.builds.map((b) => (
                    <tr
                      key={b.id}
                      className="hover:bg-elevated/30 transition-colors"
                    >
                      <td className="px-5 py-3.5">
                        <BuildStatusBadge status={b.status} />
                      </td>
                      <td className="px-5 py-3.5 font-medium text-ink">
                        <div>{b.projectName}</div>
                        <div className="font-mono text-xs text-ink-muted">
                          {b.id}
                        </div>
                      </td>
                      <td className="px-5 py-3.5">
                        <div>{b.buildProfile}</div>
                        <div className="font-mono text-xs text-ink-secondary">
                          {b.targetVariant ?? "—"}
                        </div>
                      </td>
                      <td className="px-5 py-3.5 font-mono tabular-nums">
                        <span className="text-error">{b.errorCount} err</span>{" "}
                        ·{" "}
                        <span className="text-warning">
                          {b.warningCount} warn
                        </span>
                      </td>
                      <td className="px-5 py-3.5 font-mono tabular-nums">
                        {b.durationMs != null
                          ? `${(b.durationMs / 1000).toFixed(2)}s`
                          : "—"}
                      </td>
                      <td className="px-5 py-3.5 font-mono text-xs text-ink-secondary">
                        {b.startedAt}
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        <div className="inline-flex items-center gap-2">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => setDetailBuild(b)}
                          >
                            <Eye className="h-3.5 w-3.5" />
                            Inspect
                          </Button>
                          <a
                            href={`/api/reports/${encodeURIComponent(b.id)}?format=markdown`}
                            className="inline-flex h-8.5 items-center gap-1 rounded-lg border border-border-subtle px-2.5 text-xs text-ink hover:bg-elevated transition-colors"
                            title="Export Markdown report"
                          >
                            <Download className="h-3.5 w-3.5" />
                          </a>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {history.totalPages > 1 ? (
            <div className="flex items-center justify-between border-t border-border-subtle px-5 py-3.5 text-sm">
              <span className="text-ink-secondary">
                Showing page {history.page} of {history.totalPages}
              </span>
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={history.page <= 1}
                  onClick={() => void applyFilters(history.page - 1)}
                >
                  <ChevronLeft className="h-4 w-4" />
                  Prev
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={history.page >= history.totalPages}
                  onClick={() => void applyFilters(history.page + 1)}
                >
                  Next
                  <ChevronRight className="h-4 w-4" />
                </Button>
              </div>
            </div>
          ) : null}
        </CardContent>
      </Card>

      <Modal
        open={Boolean(detailBuild)}
        onClose={() => setDetailBuild(null)}
        title={
          detailBuild
            ? `🕒 Build ${detailBuild.id} — ${detailBuild.projectName}`
            : "Build Details"
        }
        description="Persisted build snapshot, exit code, and diagnostics"
        className="max-w-2xl"
        footer={
          detailBuild ? (
            <>
              <Link
                href="/terminal"
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border-subtle px-3.5 text-sm font-medium text-ink hover:bg-elevated"
              >
                <Terminal className="h-4 w-4" />
                Logs
              </Link>
              <Link
                href="/diagnostics"
                className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-accent px-3.5 text-sm font-medium text-white hover:bg-accent-hover"
              >
                <Stethoscope className="h-4 w-4" />
                Diagnostics
              </Link>
            </>
          ) : null
        }
      >
        {detailBuild ? (
          <div className="space-y-4 text-sm">
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-xl border border-border-subtle bg-elevated/35 p-3.5">
                <div className="text-xs text-ink-secondary">Status</div>
                <div className="mt-1.5">
                  <BuildStatusBadge status={detailBuild.status} />
                </div>
              </div>
              <div className="rounded-xl border border-border-subtle bg-elevated/35 p-3.5">
                <div className="text-xs text-ink-secondary">Exit Code</div>
                <div className="mt-1.5 font-mono font-semibold text-ink">
                  {detailBuild.exitCode ?? "—"}
                </div>
              </div>
            </div>
            <div>
              <div className="mb-1.5 text-xs font-semibold text-ink">
                Command Summary
              </div>
              <pre className="overflow-x-auto rounded-xl border border-border-subtle bg-terminal p-3.5 font-mono text-xs text-slate-100">
                {detailBuild.commandSummary ?? "—"}
              </pre>
            </div>
            <div>
              <div className="mb-1.5 text-xs font-semibold text-ink">
                Configuration Snapshot
              </div>
              <pre className="max-h-44 overflow-auto rounded-xl border border-border-subtle bg-elevated/40 p-3.5 font-mono text-xs text-ink">
                {detailBuild.configurationSnapshot}
              </pre>
            </div>
          </div>
        ) : null}
      </Modal>
    </div>
  );
}
