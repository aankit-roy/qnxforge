import { ModuleFoundationView } from "@/components/layout/module-foundation-view";

export default function CompilerPage() {
  return (
    <ModuleFoundationView
      title="Compiler"
      description="Inspect verified qcc toolchain capabilities, supported options, and target flags."
      icon="cpu"
      targetPhase={5}
      capabilities={[
        "Expose only compiler flags verified against the installed QNX SDP 8.0 qcc binary",
        "Inspect target-specific compilation profiles (aarch64le, x86_64)",
        "Preview exact spawn argument arrays before running a build",
        "Detect unsupported compiler options before invoking qcc",
      ]}
    />
  );
}
