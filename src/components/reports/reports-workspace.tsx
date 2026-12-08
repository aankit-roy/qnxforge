"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Download, FileBarChart, FileJson, FileText } from "lucide-react";
import {
  BuildAnalyticsChart,
  type AnalyticsDayPoint,
} from "@/components/analytics/build-analytics-chart";
import { BuildStatusBadge } from "@/components/builds/build-status-badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import type { BuildRecordSummary } from "@/types/build";

export function ReportsWorkspace() {
  const [builds, setBuilds] = useState<BuildRecordSummary[]>([]);
  const [series, setSeries] = useState<AnalyticsDayPoint[]>([]);

  useEffect(() => {
    let active = true;
    Promise.all([
      fetch("/api/builds?limit=30", { cache: "no-store" }).then((r) =>
        r.ok ? r.json() : null
      ),
      fetch("/api/overview", { cache: "no-store" }).then((r) =>
        r.ok ? r.json() : null
      ),
    ])
      .then(([bData, oData]) => {
        if (!active) return;
        if (bData?.builds) setBuilds(bData.builds);
        if (oData?.analyticsSeries) setSeries(oData.analyticsSeries);
      })
      .catch(() => {
        // Keep initial empty arrays
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="space-y-6">
      <section className="flex flex-col gap-3 rounded-xl border border-border-subtle bg-surface p-5 shadow-[var(--shadow-card)] sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-ink">
            Reports & Build Analytics
          </h1>
          <p className="text-xs text-ink-secondary">
            Real build outcome trends from SQLite and exportable build /
            diagnostic reports.
          </p>
        </div>

        <Link
          href="/history"
          className="inline-flex h-8 items-center rounded-lg border border-border-subtle px-3 text-xs font-medium text-ink hover:bg-elevated"
        >
          View Build History
        </Link>
      </section>

      <Card>
        <CardHeader>
          <div className="space-y-0.5">
            <CardTitle>Build Outcome Trend</CardTitle>
            <CardDescription>
              Daily successful vs. failed QNX builds recorded in SQLite
            </CardDescription>
          </div>
        </CardHeader>
        <CardContent>
          <BuildAnalyticsChart series={series} height={240} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <div className="space-y-0.5">
            <CardTitle>Exportable Build Reports</CardTitle>
            <CardDescription>
              Download Markdown summary, structured JSON report, or raw compiler
              log
            </CardDescription>
          </div>
        </CardHeader>
        <CardContent>
          {builds.length === 0 ? (
            <EmptyState
              icon={FileBarChart}
              title="No build reports available"
              description="Run a build in Build Center to generate exportable build and diagnostic reports."
            />
          ) : (
            <div className="overflow-x-auto rounded-lg border border-border-subtle">
              <table className="w-full min-w-[660px] border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-border-subtle bg-elevated/50 text-[11px] font-semibold uppercase tracking-wider text-ink-secondary">
                    <th className="px-4 py-2.5">Status</th>
                    <th className="px-4 py-2.5">Project</th>
                    <th className="px-4 py-2.5">Target</th>
                    <th className="px-4 py-2.5">Timestamp</th>
                    <th className="px-4 py-2.5 text-right">Exports</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border-subtle">
                  {builds.map((b) => (
                    <tr key={b.id} className="hover:bg-elevated/30">
                      <td className="px-4 py-3">
                        <BuildStatusBadge status={b.status} />
                      </td>
                      <td className="px-4 py-3 font-medium text-ink">
                        {b.projectName}
                      </td>
                      <td className="px-4 py-3 font-mono text-[11px] text-ink-secondary">
                        {b.targetVariant ?? "—"}
                      </td>
                      <td className="px-4 py-3 font-mono text-[11px] text-ink-secondary">
                        {b.startedAt}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <a
                            href={`/api/reports/${encodeURIComponent(b.id)}?format=markdown`}
                            className="inline-flex h-7 items-center gap-1 rounded-md border border-border-subtle px-2.5 text-xs font-medium text-ink hover:bg-elevated"
                          >
                            <FileText className="h-3.5 w-3.5" />
                            Markdown
                          </a>
                          <a
                            href={`/api/reports/${encodeURIComponent(b.id)}?format=json`}
                            className="inline-flex h-7 items-center gap-1 rounded-md border border-border-subtle px-2.5 text-xs font-medium text-ink hover:bg-elevated"
                          >
                            <FileJson className="h-3.5 w-3.5" />
                            JSON
                          </a>
                          <a
                            href={`/api/builds/${encodeURIComponent(b.id)}/download`}
                            className="inline-flex h-7 items-center gap-1 rounded-md border border-border-subtle px-2.5 text-xs font-medium text-ink hover:bg-elevated"
                          >
                            <Download className="h-3.5 w-3.5" />
                            .log
                          </a>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
