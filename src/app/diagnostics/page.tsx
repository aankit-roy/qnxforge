import { ModuleFoundationView } from "@/components/layout/module-foundation-view";

export default function DiagnosticsPage() {
  return (
    <ModuleFoundationView
      title="Diagnostics"
      description="Parse real compiler output into categorized errors, warnings, and actionable fixes."
      icon="stethoscope"
      targetPhase={5}
      capabilities={[
        "Parse file paths, line numbers, columns, and messages from qcc/linker output",
        "Categorize missing headers, include path issues, linker errors, and undefined references",
        "Preserve unrecognized diagnostics as raw compiler output without dropping lines",
        "Provide optional server-side AI-assisted root-cause explanations in Phase 6",
      ]}
    />
  );
}
