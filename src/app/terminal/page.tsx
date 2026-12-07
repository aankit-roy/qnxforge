import { ModuleFoundationView } from "@/components/layout/module-foundation-view";

export default function TerminalPage() {
  return (
    <ModuleFoundationView
      title="Terminal / Logs"
      description="Inspect timestamped stdout and stderr logs captured from local QNX agent executions."
      icon="terminal"
      targetPhase={4}
      capabilities={[
        "Monospace dark terminal surface with clear stdout and stderr differentiation",
        "Search within captured compiler logs and toggle auto-scroll",
        "Copy full logs to clipboard or download raw build log files",
        "Review persisted log files linked from SQLite build records",
      ]}
    />
  );
}
