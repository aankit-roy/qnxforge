import { ModuleFoundationView } from "@/components/layout/module-foundation-view";

export default function ProjectsPage() {
  return (
    <ModuleFoundationView
      title="Projects"
      description="Create, register, and inspect local Windows 11 QNX SDP 8.0 project directories."
      icon="folder-git-2"
      targetPhase={2}
      capabilities={[
        "Register existing Windows QNX project directories with path access validation",
        "Store project metadata, target architecture, and build profiles in SQLite",
        "Search, filter, sort, and toggle between Grid and List project views",
        "Browse project files and edit supported configuration files via Monaco Editor",
      ]}
    />
  );
}
