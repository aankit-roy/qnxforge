import {
  Cpu,
  FileBarChart,
  FolderGit2,
  Hammer,
  History,
  LayoutDashboard,
  ServerCog,
  Settings,
  SlidersHorizontal,
  Stethoscope,
  Terminal,
  type LucideProps,
} from "lucide-react";
import type { NavIconName } from "@/types/navigation";

const ICON_MAP = {
  "layout-dashboard": LayoutDashboard,
  "folder-git-2": FolderGit2,
  hammer: Hammer,
  cpu: Cpu,
  stethoscope: Stethoscope,
  "sliders-horizontal": SlidersHorizontal,
  terminal: Terminal,
  history: History,
  "file-bar-chart": FileBarChart,
  "server-cog": ServerCog,
  settings: Settings,
} as const;

export function NavIcon({
  name,
  ...props
}: { name: NavIconName } & LucideProps) {
  const Icon = ICON_MAP[name];
  return <Icon {...props} />;
}
