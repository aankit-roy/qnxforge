export type NavSectionId = "workspace" | "development" | "history" | "system";

export type NavIconName =
  | "layout-dashboard"
  | "folder-git-2"
  | "hammer"
  | "cpu"
  | "stethoscope"
  | "sliders-horizontal"
  | "terminal"
  | "history"
  | "file-bar-chart"
  | "server-cog"
  | "settings";

export interface NavItem {
  id: string;
  label: string;
  emoji: string;
  href: string;
  icon: NavIconName;
  section: NavSectionId;
  phase: 1 | 2 | 3 | 4 | 5 | 6;
  description: string;
}

export interface NavSection {
  id: NavSectionId;
  label: string;
  items: NavItem[];
}
