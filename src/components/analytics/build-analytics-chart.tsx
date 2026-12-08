"use client";

import { startTransition, useEffect, useState } from "react";
import { BarChart3 } from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { EmptyState } from "@/components/ui/empty-state";

export interface AnalyticsDayPoint {
  date: string;
  successful: number;
  failed: number;
  other: number;
}

export function BuildAnalyticsChart({
  series,
  height = 210,
}: {
  series: AnalyticsDayPoint[];
  height?: number;
}) {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    startTransition(() => {
      setMounted(true);
    });
  }, []);

  if (series.length === 0) {
    return (
      <EmptyState
        icon={BarChart3}
        title="Insufficient build history"
        description="Charts appear automatically once SQLite stores verified QNX build records."
        className="py-8"
      />
    );
  }

  if (!mounted) {
    return <div style={{ height }} className="w-full rounded-lg bg-elevated/30" />;
  }

  return (
    <div style={{ width: "100%", height }}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart
          data={series}
          margin={{ top: 8, right: 8, left: -20, bottom: 0 }}
        >
          <CartesianGrid
            strokeDasharray="3 3"
            stroke="var(--border-subtle)"
            vertical={false}
          />
          <XAxis
            dataKey="date"
            tick={{ fontSize: 11, fill: "var(--text-secondary)" }}
            axisLine={{ stroke: "var(--border-subtle)" }}
            tickLine={false}
          />
          <YAxis
            allowDecimals={false}
            tick={{ fontSize: 11, fill: "var(--text-secondary)" }}
            axisLine={false}
            tickLine={false}
          />
          <Tooltip
            contentStyle={{
              backgroundColor: "var(--bg-card)",
              borderColor: "var(--border-subtle)",
              borderRadius: "8px",
              fontSize: "12px",
              color: "var(--text-primary)",
            }}
          />
          <Bar
            dataKey="successful"
            name="Successful"
            fill="var(--status-success)"
            radius={[4, 4, 0, 0]}
            maxBarSize={32}
          />
          <Bar
            dataKey="failed"
            name="Failed"
            fill="var(--status-error)"
            radius={[4, 4, 0, 0]}
            maxBarSize={32}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
