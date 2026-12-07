import { ModuleFoundationView } from "@/components/layout/module-foundation-view";

export default function BuildCenterPage() {
  return (
    <ModuleFoundationView
      title="Build Center"
      description="Configure target architectures, trigger real qcc builds, and stream compiler output."
      icon="hammer"
      targetPhase={4}
      capabilities={[
        "Select registered QNX projects, build profiles, and verified target architectures",
        "Start, cancel, clean, and rebuild via the authenticated local Windows 11 agent",
        "Stream timestamped stdout and stderr with error and warning highlighting",
        "Enforce configurable build timeouts and capture real compiler exit codes",
      ]}
    />
  );
}
