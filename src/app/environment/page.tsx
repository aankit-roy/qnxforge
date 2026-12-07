import { ModuleFoundationView } from "@/components/layout/module-foundation-view";

export default function EnvironmentPage() {
  return (
    <ModuleFoundationView
      title="QNX Environment"
      description="Detect QNX SDP 8.0, verify QNX_HOST and QNX_TARGET, and manage the local Windows agent."
      icon="server-cog"
      targetPhase={3}
      capabilities={[
        "Connect to the authenticated local Windows 11 QNX agent bound to 127.0.0.1",
        "Detect QNX SDP 8.0 installation path, QNX_HOST, QNX_TARGET, and qcc.exe",
        "Display verified toolchain version and last environment check timestamp",
        "Configure custom QNX SDP 8.0 path safely without overwriting system variables",
      ]}
    />
  );
}
