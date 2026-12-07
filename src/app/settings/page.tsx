import { ModuleFoundationView } from "@/components/layout/module-foundation-view";

export default function SettingsPage() {
  return (
    <ModuleFoundationView
      title="Settings"
      description="Configure local QNX agent endpoint, authentication token, timeouts, and workspace preferences."
      icon="settings"
      targetPhase={3}
      capabilities={[
        "Configure local agent URL and bearer authentication token",
        "Set default build timeout limits and allowed Windows project root paths",
        "Manage Light, Dark, and System theme persistence",
        "Configure optional server-side AI diagnostic provider settings (Phase 6)",
      ]}
    />
  );
}
