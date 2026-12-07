import { ModuleFoundationView } from "@/components/layout/module-foundation-view";

export default function HistoryPage() {
  return (
    <ModuleFoundationView
      title="Build History"
      description="Search, filter, and inspect persisted QNX build records and configuration snapshots."
      icon="history"
      targetPhase={6}
      capabilities={[
        "Persist build ID, project, profile, duration, exit code, and diagnostic counts in SQLite",
        "Filter by project, status, date range, and build profile with pagination",
        "Inspect full original build output and configuration snapshot per build",
        "Compare build outcomes over time without fabricated metrics",
      ]}
    />
  );
}
