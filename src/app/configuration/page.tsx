import { ModuleFoundationView } from "@/components/layout/module-foundation-view";

export default function ConfigurationPage() {
  return (
    <ModuleFoundationView
      title="Configuration"
      description="Validate QNX Makefiles, include paths, library directories, and environment variables."
      icon="sliders-horizontal"
      targetPhase={5}
      capabilities={[
        "Inspect QNX project structure, Makefile / common.mk, and CMake toolchain files",
        "Verify include directories, library directories, and target architecture alignment",
        "Report passed checks, warnings, and errors based on verified QNX rules",
        "Never modify project configuration files without explicit developer confirmation",
      ]}
    />
  );
}
