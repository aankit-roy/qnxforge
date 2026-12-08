"use client";

import {
  startTransition,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ChevronLeft,
  ChevronRight,
  FolderOpen,
  Laptop,
  Menu,
  PanelRightOpen,
  X,
} from "lucide-react";
import { useAgentStatus } from "@/components/agent/agent-status-provider";
import { ThemeSwitcher } from "@/components/theme/theme-switcher";
import { Button } from "@/components/ui/button";
import { AgentStatusBadge } from "@/components/ui/status-indicator";
import { getNavItemByPath, NAV_SECTIONS } from "@/lib/navigation";
import { cn } from "@/lib/utils";
import { ContextInspector } from "./context-inspector";
import { NavIcon } from "./nav-icon";
import {
  HeaderTransitionPill,
  TopNavigationBarLoader,
  useRouteTransitionIndicator,
} from "./navigation-progress";
import { QnxForgeLogo } from "./qnxforge-logo";

const SIDEBAR_STORAGE_KEY = "qnxforge-sidebar-collapsed";

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const activeNav = getNavItemByPath(pathname);
  const { status } = useAgentStatus();
  const isNavigating = useRouteTransitionIndicator();

  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [inspectorOpen, setInspectorOpen] = useState(false);

  // Restore sidebar preference cleanly after mount
  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(SIDEBAR_STORAGE_KEY);
      if (saved === "true") {
        startTransition(() => setSidebarCollapsed(true));
      }
    } catch {
      // Ignore storage access restrictions
    }
  }, []);

  // Close mobile drawer on route change
  useEffect(() => {
    startTransition(() => {
      setMobileDrawerOpen(false);
    });
  }, [pathname]);

  // Close mobile drawer on Escape key
  useEffect(() => {
    if (!mobileDrawerOpen) {
      return;
    }
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setMobileDrawerOpen(false);
      }
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [mobileDrawerOpen]);

  const toggleSidebarCollapsed = () => {
    setSidebarCollapsed((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(SIDEBAR_STORAGE_KEY, String(next));
      } catch {
        // Ignore storage access restrictions
      }
      return next;
    });
  };

  const renderSidebarContent = (collapsed: boolean, isMobile = false) => (
    <div className="flex h-full flex-col bg-sidebar text-ink">
      {/* Brand header */}
      <div
        className={cn(
          "flex h-16 shrink-0 items-center border-b border-border-subtle px-4",
          collapsed ? "justify-center" : "justify-between"
        )}
      >
        <Link
          href="/"
          className="min-w-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/60 rounded-lg"
        >
          <QnxForgeLogo collapsed={collapsed} />
        </Link>
        {isMobile ? (
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setMobileDrawerOpen(false)}
            aria-label="Close navigation menu"
          >
            <X className="h-4 w-4" />
          </Button>
        ) : null}
      </div>

      {/* Workspace & Agent summary */}
      {!collapsed ? (
        <div className="space-y-2.5 border-b border-border-subtle px-4 py-3.5">
          <div className="flex items-center justify-between gap-2 rounded-xl border border-border-subtle bg-elevated/50 px-3 py-2.5">
            <div className="flex items-center gap-2.5 min-w-0">
              <FolderOpen
                className="h-4 w-4 shrink-0 text-accent"
                aria-hidden="true"
              />
              <div className="min-w-0">
                <div className="truncate text-sm font-semibold text-ink">
                  Local Workspace
                </div>
                <div className="truncate text-xs text-ink-secondary">
                  Windows 11 Host
                </div>
              </div>
            </div>
          </div>
          <Link
            href="/environment"
            className="flex items-center justify-between rounded-xl border border-border-subtle bg-surface/70 px-3 py-2 transition-colors hover:border-border-strong"
          >
            <span className="text-xs font-medium text-ink-secondary">
              Agent
            </span>
            <AgentStatusBadge state={status.state} compact />
          </Link>
        </div>
      ) : (
        <div className="flex justify-center border-b border-border-subtle py-3.5">
          <Link
            href="/environment"
            title="QNX Agent status"
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-border-subtle bg-elevated/50"
          >
            <span
              className={cn(
                "h-3 w-3 rounded-full",
                status.state === "connected_qnx"
                  ? "bg-success"
                  : status.state === "agent_no_toolchain"
                  ? "bg-warning"
                  : status.state === "demo"
                  ? "bg-accent-secondary"
                  : "bg-error"
              )}
            />
          </Link>
        </div>
      )}

      {/* Navigation sections */}
      <nav
        aria-label="Primary navigation"
        className="flex-1 space-y-6 overflow-y-auto px-3 py-5"
      >
        {NAV_SECTIONS.map((section) => (
          <div key={section.id} className="space-y-1.5">
            {!collapsed ? (
              <div className="px-3 pb-1 text-[11px] font-bold uppercase tracking-wider text-ink-muted">
                {section.label}
              </div>
            ) : (
              <div className="mx-auto my-1.5 h-px w-7 bg-border-subtle" />
            )}
            <ul className="space-y-1">
              {section.items.map((item) => {
                const isActive =
                  item.href === "/"
                    ? pathname === "/"
                    : pathname.startsWith(item.href);

                return (
                  <li key={item.id}>
                    <Link
                      href={item.href}
                      title={collapsed ? `${item.emoji} ${item.label}` : undefined}
                      aria-current={isActive ? "page" : undefined}
                      className={cn(
                        "group flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-all duration-150",
                        collapsed && "justify-center px-0",
                        isActive
                          ? "bg-accent/14 text-accent border border-accent/25 shadow-xs"
                          : "text-ink-secondary hover:bg-elevated/75 hover:text-ink border border-transparent"
                      )}
                    >
                      <NavIcon
                        name={item.icon}
                        className={cn(
                          "h-4.5 w-4.5 shrink-0 transition-colors",
                          isActive
                            ? "text-accent"
                            : "text-ink-secondary group-hover:text-ink"
                        )}
                        aria-hidden="true"
                      />
                      {!collapsed ? (
                        <span className="flex items-center gap-2 truncate">
                          <span aria-hidden="true" className="text-sm leading-none">
                            {item.emoji}
                          </span>
                          <span className="truncate">{item.label}</span>
                        </span>
                      ) : null}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      {/* Footer: developer identity + collapse button */}
      <div className="shrink-0 border-t border-border-subtle p-3 space-y-2.5">
        {!collapsed ? (
          <div className="flex items-center justify-between gap-2 rounded-xl bg-elevated/50 px-3 py-2.5 border border-border-subtle">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-accent/15 text-accent">
                <Laptop className="h-4 w-4" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <div className="truncate text-sm font-medium text-ink">
                  Local Developer
                </div>
                <div className="truncate text-xs text-ink-secondary">
                  QNX SDP 8.0 Host
                </div>
              </div>
            </div>
          </div>
        ) : null}

        {!isMobile ? (
          <button
            type="button"
            onClick={toggleSidebarCollapsed}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            className={cn(
              "flex w-full items-center gap-2 rounded-xl border border-border-subtle bg-surface/75 px-3 py-2 text-xs font-medium text-ink-secondary transition-colors hover:bg-elevated hover:text-ink cursor-pointer",
              collapsed ? "justify-center px-0" : "justify-between"
            )}
          >
            {!collapsed ? <span>Collapse sidebar</span> : null}
            {collapsed ? (
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            ) : (
              <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            )}
          </button>
        ) : null}
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen w-full bg-canvas text-ink">
      <TopNavigationBarLoader active={isNavigating} />

      {/* Desktop / Tablet collapsible sidebar */}
      <aside
        className={cn(
          "hidden md:flex md:shrink-0 md:flex-col border-r border-border-subtle transition-[width] duration-200 sticky top-0 h-screen",
          sidebarCollapsed ? "md:w-[74px]" : "md:w-[268px]"
        )}
      >
        {renderSidebarContent(sidebarCollapsed, false)}
      </aside>

      {/* Mobile slide-out navigation drawer */}
      {mobileDrawerOpen ? (
        <div className="fixed inset-0 z-50 flex md:hidden">
          <div
            className="fixed inset-0 bg-black/65 backdrop-blur-[2px]"
            onClick={() => setMobileDrawerOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative z-10 h-full w-[280px] max-w-[85vw] border-r border-border-subtle shadow-[var(--shadow-elevated)]">
            {renderSidebarContent(false, true)}
          </aside>
        </div>
      ) : null}

      {/* Main workspace column */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top navigation bar */}
        <header className="sticky top-0 z-30 flex h-16 shrink-0 items-center justify-between gap-3 border-b border-border-subtle bg-sidebar/92 px-4 backdrop-blur-md sm:px-6 lg:px-8">
          <div className="flex items-center gap-3 min-w-0">
            <Button
              variant="ghost"
              size="icon"
              className="md:hidden shrink-0"
              onClick={() => setMobileDrawerOpen(true)}
              aria-label="Open navigation menu"
            >
              <Menu className="h-5 w-5" />
            </Button>

            <div className="flex items-center gap-2 min-w-0 text-sm">
              <span className="hidden sm:inline text-ink-secondary">
                QNXForge
              </span>
              <span className="hidden sm:inline text-ink-muted">/</span>
              <span className="flex items-center gap-1.5 truncate font-semibold text-ink">
                <span aria-hidden="true">{activeNav.emoji}</span>
                <span>{activeNav.label}</span>
              </span>
            </div>

            <HeaderTransitionPill active={isNavigating} />
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <Link href="/environment" className="hidden sm:inline-flex">
              <AgentStatusBadge state={status.state} />
            </Link>
            <Link href="/environment" className="sm:hidden">
              <AgentStatusBadge state={status.state} compact />
            </Link>

            <ThemeSwitcher />

            <Button
              variant={inspectorOpen ? "secondary" : "outline"}
              size="icon"
              onClick={() => setInspectorOpen((prev) => !prev)}
              title={
                inspectorOpen
                  ? "Close environment inspector"
                  : "Open environment inspector"
              }
              aria-label="Toggle environment inspector"
              aria-pressed={inspectorOpen}
            >
              <PanelRightOpen className="h-4.5 w-4.5" />
            </Button>
          </div>
        </header>

        {/* Main content + optional contextual right panel */}
        <div className="flex min-w-0 flex-1">
          <main className="min-w-0 flex-1 px-4 py-7 sm:px-6 lg:px-8">
            <div key={pathname} className="qnx-page-enter mx-auto w-full max-w-[1440px]">
              {children}
            </div>
          </main>

          {inspectorOpen ? (
            <div className="hidden lg:block lg:w-84 lg:shrink-0 sticky top-16 h-[calc(100vh-4rem)]">
              <ContextInspector onClose={() => setInspectorOpen(false)} />
            </div>
          ) : null}
        </div>
      </div>

      {/* Mobile/tablet slide-over inspector when toggled */}
      {inspectorOpen ? (
        <div className="fixed inset-0 z-50 flex justify-end lg:hidden">
          <div
            className="fixed inset-0 bg-black/65"
            onClick={() => setInspectorOpen(false)}
            aria-hidden="true"
          />
          <div className="relative z-10 h-full w-84 max-w-[90vw] shadow-[var(--shadow-elevated)]">
            <ContextInspector onClose={() => setInspectorOpen(false)} />
          </div>
        </div>
      ) : null}
    </div>
  );
}
