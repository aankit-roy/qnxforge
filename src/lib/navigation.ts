export type { NavIconName, NavItem, NavSection, NavSectionId } from "@/types/navigation";
import type { NavSection } from "@/types/navigation";

export const NAV_SECTIONS: NavSection[] = [
  {
    id: "workspace",
    label: "WORKSPACE",
    items: [
      {
        id: "overview",
        label: "Overview",
        emoji: "🧭",
        href: "/",
        icon: "layout-dashboard",
        section: "workspace",
        phase: 1,
        description: "Workspace status, environment readiness, and build overview.",
      },
      {
        id: "projects",
        label: "Projects",
        emoji: "📁",
        href: "/projects",
        icon: "folder-git-2",
        section: "workspace",
        phase: 2,
        description: "Register and inspect local Windows QNX SDP 8.0 project directories.",
      },
      {
        id: "build-center",
        label: "Build Center",
        emoji: "⚡",
        href: "/build-center",
        icon: "hammer",
        section: "workspace",
        phase: 4,
        description: "Configure targets, trigger real qcc builds, and monitor live output.",
      },
    ],
  },
  {
    id: "development",
    label: "DEVELOPMENT",
    items: [
      {
        id: "compiler",
        label: "Compiler",
        emoji: "🛠️",
        href: "/compiler",
        icon: "cpu",
        section: "development",
        phase: 5,
        description: "Inspect verified qcc toolchain options, target profiles, and flags.",
      },
      {
        id: "diagnostics",
        label: "Diagnostics",
        emoji: "🩺",
        href: "/diagnostics",
        icon: "stethoscope",
        section: "development",
        phase: 5,
        description: "Structured compiler error parsing, categorization, and troubleshooting.",
      },
      {
        id: "configuration",
        label: "Configuration",
        emoji: "⚙️",
        href: "/configuration",
        icon: "sliders-horizontal",
        section: "development",
        phase: 5,
        description: "Validate QNX Makefiles, CMake toolchains, and include/library paths.",
      },
      {
        id: "terminal",
        label: "Terminal / Logs",
        emoji: "🖥️",
        href: "/terminal",
        icon: "terminal",
        section: "development",
        phase: 4,
        description: "Inspect timestamped stdout/stderr streams captured from the local agent.",
      },
    ],
  },
  {
    id: "history",
    label: "HISTORY",
    items: [
      {
        id: "history",
        label: "Build History",
        emoji: "🕒",
        href: "/history",
        icon: "history",
        section: "history",
        phase: 6,
        description: "Browse persisted SQLite build executions, exit codes, and durations.",
      },
      {
        id: "reports",
        label: "Reports",
        emoji: "📊",
        href: "/reports",
        icon: "file-bar-chart",
        section: "history",
        phase: 6,
        description: "Export diagnostic summaries and build reports.",
      },
    ],
  },
  {
    id: "system",
    label: "SYSTEM",
    items: [
      {
        id: "environment",
        label: "QNX Environment",
        emoji: "🔌",
        href: "/environment",
        icon: "server-cog",
        section: "system",
        phase: 3,
        description: "Verify QNX_HOST, QNX_TARGET, qcc availability, and local agent health.",
      },
      {
        id: "settings",
        label: "Settings",
        emoji: "🔧",
        href: "/settings",
        icon: "settings",
        section: "system",
        phase: 3,
        description: "Configure local agent endpoint, authentication token, and UI preferences.",
      },
    ],
  },
];

export const ALL_NAV_ITEMS = NAV_SECTIONS.flatMap((section) => section.items);

export function getNavItemByPath(pathname: string) {
  if (pathname === "/") {
    return ALL_NAV_ITEMS[0];
  }
  return (
    ALL_NAV_ITEMS.find(
      (item) => item.href !== "/" && pathname.startsWith(item.href)
    ) ?? ALL_NAV_ITEMS[0]
  );
}
