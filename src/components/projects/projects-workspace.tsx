"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  Cpu,
  FolderGit2,
  FolderOpen,
  FolderPlus,
  LayoutGrid,
  List,
  Search,
  Trash2,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Modal } from "@/components/ui/modal";
import { Skeleton } from "@/components/ui/skeleton";
import type { ProjectSummary } from "@/types/project";
import { ProjectFormModal } from "./project-form-modal";

type SortKey = "updated" | "name" | "builds";

export function ProjectsWorkspace() {
  const [projects, setProjects] = useState<ProjectSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [search, setSearch] = useState("");
  const [archFilter, setArchFilter] = useState<string>("all");
  const [typeFilter, setTypeFilter] = useState<string>("all");
  const [sortBy, setSortBy] = useState<SortKey>("updated");
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");

  const [formOpen, setFormOpen] = useState(false);
  const [formMode, setFormMode] = useState<"scaffold" | "import">("scaffold");
  const [deleteTarget, setDeleteTarget] = useState<ProjectSummary | null>(
    null
  );
  const [deleting, setDeleting] = useState(false);

  const loadProjects = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/projects", { cache: "no-store" });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Failed to load projects.");
        return;
      }
      setProjects(data.projects ?? []);
    } catch {
      setError("Unable to load projects from the local backend.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    fetch("/api/projects", { cache: "no-store" })
      .then(async (res) => {
        const data = await res.json();
        if (!active) return;
        if (!res.ok) {
          setError(data.error ?? "Failed to load projects.");
          return;
        }
        setProjects(data.projects ?? []);
      })
      .catch(() => {
        if (active) {
          setError("Unable to load projects from the local backend.");
        }
      })
      .finally(() => {
        if (active) {
          setLoading(false);
        }
      });
    return () => {
      active = false;
    };
  }, []);

  const filteredProjects = useMemo(() => {
    const query = search.trim().toLowerCase();
    return projects
      .filter((p) => {
        if (archFilter !== "all" && p.targetArchitecture !== archFilter) {
          return false;
        }
        if (typeFilter !== "all" && p.projectType !== typeFilter) {
          return false;
        }
        if (!query) {
          return true;
        }
        return (
          p.name.toLowerCase().includes(query) ||
          p.directory.toLowerCase().includes(query) ||
          p.description.toLowerCase().includes(query)
        );
      })
      .sort((a, b) => {
        if (sortBy === "name") {
          return a.name.localeCompare(b.name);
        }
        if (sortBy === "builds") {
          return b.buildCount - a.buildCount;
        }
        return b.updatedAt.localeCompare(a.updatedAt);
      });
  }, [projects, search, archFilter, typeFilter, sortBy]);

  const handleOpenCreate = (mode: "scaffold" | "import") => {
    setFormMode(mode);
    setFormOpen(true);
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) {
      return;
    }
    setDeleting(true);
    try {
      const res = await fetch(`/api/projects/${deleteTarget.id}`, {
        method: "DELETE",
      });
      if (res.ok) {
        setProjects((prev) => prev.filter((p) => p.id !== deleteTarget.id));
        setDeleteTarget(null);
      }
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <section className="flex flex-col gap-4 rounded-xl border border-border-subtle bg-surface p-5 shadow-[var(--shadow-card)] sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-semibold tracking-tight text-ink">
              Projects
            </h1>
            <Badge tone="neutral" className="tabular-nums">
              {projects.length} registered
            </Badge>
          </div>
          <p className="text-xs text-ink-secondary">
            Create standalone QNX SDP 8.0 starter projects or import existing
            local Windows 11 QNX project directories.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <Button
            variant="outline"
            size="md"
            onClick={() => handleOpenCreate("import")}
          >
            <FolderOpen className="h-3.5 w-3.5" aria-hidden="true" />
            Import Existing
          </Button>
          <Button
            variant="primary"
            size="md"
            onClick={() => handleOpenCreate("scaffold")}
          >
            <FolderPlus className="h-3.5 w-3.5" aria-hidden="true" />
            Create Project
          </Button>
        </div>
      </section>

      {/* Toolbar */}
      <section className="flex flex-col gap-3 rounded-xl border border-border-subtle bg-surface p-3.5 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1 max-w-md">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-muted"
            aria-hidden="true"
          />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by name, directory, or description..."
            className="h-8.5 w-full rounded-lg border border-border-subtle bg-canvas pl-8.5 pr-3 text-xs text-ink placeholder:text-ink-muted focus:border-accent focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Filter by target architecture"
            value={archFilter}
            onChange={(e) => setArchFilter(e.target.value)}
            className="h-8.5 rounded-lg border border-border-subtle bg-canvas px-2.5 text-xs text-ink focus:border-accent focus:outline-none"
          >
            <option value="all">All Architectures</option>
            <option value="x86_64">x86_64</option>
            <option value="aarch64le">aarch64le</option>
          </select>

          <select
            aria-label="Filter by project type"
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            className="h-8.5 rounded-lg border border-border-subtle bg-canvas px-2.5 text-xs text-ink focus:border-accent focus:outline-none"
          >
            <option value="all">All Types</option>
            <option value="qnx-make">QNX Make</option>
            <option value="qcc-direct">Direct qcc</option>
            <option value="cmake">CMake</option>
          </select>

          <select
            aria-label="Sort projects"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as SortKey)}
            className="h-8.5 rounded-lg border border-border-subtle bg-canvas px-2.5 text-xs text-ink focus:border-accent focus:outline-none"
          >
            <option value="updated">Recently Updated</option>
            <option value="name">Name (A–Z)</option>
            <option value="builds">Most Builds</option>
          </select>

          <div className="inline-flex items-center rounded-lg border border-border-subtle bg-elevated/50 p-0.5">
            <button
              type="button"
              onClick={() => setViewMode("grid")}
              aria-label="Grid view"
              aria-pressed={viewMode === "grid"}
              className={`rounded-md p-1.5 cursor-pointer ${
                viewMode === "grid"
                  ? "bg-surface text-ink shadow-xs"
                  : "text-ink-secondary hover:text-ink"
              }`}
            >
              <LayoutGrid className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setViewMode("list")}
              aria-label="List view"
              aria-pressed={viewMode === "list"}
              className={`rounded-md p-1.5 cursor-pointer ${
                viewMode === "list"
                  ? "bg-surface text-ink shadow-xs"
                  : "text-ink-secondary hover:text-ink"
              }`}
            >
              <List className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </section>

      {/* Content */}
      {loading ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {[1, 2, 3].map((i) => (
            <Card key={i}>
              <CardContent className="space-y-3 p-5">
                <Skeleton className="h-5 w-1/2" />
                <Skeleton className="h-3.5 w-full" />
                <Skeleton className="h-3.5 w-2/3" />
              </CardContent>
            </Card>
          ))}
        </div>
      ) : error ? (
        <Card>
          <CardContent className="p-6">
            <EmptyState
              icon={FolderGit2}
              title="Failed to load projects"
              description={error}
              actions={
                <Button variant="outline" size="sm" onClick={loadProjects}>
                  Retry
                </Button>
              }
            />
          </CardContent>
        </Card>
      ) : projects.length === 0 ? (
        <Card>
          <CardContent className="p-6">
            <EmptyState
              icon={FolderGit2}
              title="No QNX projects registered yet"
              description="Create a new QNX SDP 8.0 starter project on your Windows drive (e.g. D:\qnx-projects\hello-qnx) or import an existing QNX project directory."
              actions={
                <>
                  <Button
                    variant="primary"
                    size="sm"
                    onClick={() => handleOpenCreate("scaffold")}
                  >
                    <FolderPlus className="h-3.5 w-3.5" />
                    Create Project
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => handleOpenCreate("import")}
                  >
                    <FolderOpen className="h-3.5 w-3.5" />
                    Import Existing Directory
                  </Button>
                </>
              }
            />
          </CardContent>
        </Card>
      ) : filteredProjects.length === 0 ? (
        <Card>
          <CardContent className="p-6">
            <EmptyState
              icon={Search}
              title="No matching projects"
              description="Try clearing your search query or architecture filter."
              actions={
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setSearch("");
                    setArchFilter("all");
                    setTypeFilter("all");
                  }}
                >
                  Reset Filters
                </Button>
              }
            />
          </CardContent>
        </Card>
      ) : viewMode === "grid" ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {filteredProjects.map((project) => (
            <Card key={project.id} className="flex flex-col justify-between">
              <CardHeader className="pb-3">
                <div className="min-w-0 space-y-1">
                  <Link
                    href={`/projects/${project.id}`}
                    className="block truncate text-sm font-semibold text-ink hover:text-accent"
                  >
                    {project.name}
                  </Link>
                  <p
                    className="truncate font-mono text-[11px] text-ink-secondary"
                    title={project.directory}
                  >
                    {project.directory}
                  </p>
                </div>
                <Badge tone="accent">{project.targetArchitecture}</Badge>
              </CardHeader>
              <CardContent className="flex flex-1 flex-col justify-between gap-4 pt-4">
                <p className="line-clamp-2 text-xs text-ink-secondary">
                  {project.description || "No description provided."}
                </p>

                <div className="space-y-3">
                  <div className="flex flex-wrap items-center gap-2 text-[11px]">
                    <Badge tone="neutral">{project.projectType}</Badge>
                    <Badge tone="neutral">{project.buildProfile}</Badge>
                    <span className="ml-auto font-mono text-ink-secondary tabular-nums">
                      {project.buildCount} builds
                    </span>
                  </div>

                  <div className="flex items-center justify-between gap-2 border-t border-border-subtle pt-3">
                    <Link
                      href={`/projects/${project.id}`}
                      className="inline-flex h-7 items-center gap-1 rounded-md bg-accent/12 px-2.5 text-xs font-medium text-accent hover:bg-accent/20 transition-colors"
                    >
                      Open Project
                      <ArrowUpRight className="h-3.5 w-3.5" />
                    </Link>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => setDeleteTarget(project)}
                      aria-label={`Remove ${project.name}`}
                      title="Remove registration"
                    >
                      <Trash2 className="h-3.5 w-3.5 text-ink-secondary hover:text-error" />
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      ) : (
        <Card>
          <CardHeader>
            <CardTitle>Registered QNX Projects</CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[680px] border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-border-subtle bg-elevated/50 text-[11px] font-semibold uppercase tracking-wider text-ink-secondary">
                    <th className="px-4 py-2.5">Project</th>
                    <th className="px-4 py-2.5">Directory</th>
                    <th className="px-4 py-2.5">Target</th>
                    <th className="px-4 py-2.5">Type / Profile</th>
                    <th className="px-4 py-2.5">Builds</th>
                    <th className="px-4 py-2.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border-subtle">
                  {filteredProjects.map((project) => (
                    <tr
                      key={project.id}
                      className="hover:bg-elevated/30 transition-colors"
                    >
                      <td className="px-4 py-3 font-medium text-ink">
                        <Link
                          href={`/projects/${project.id}`}
                          className="hover:text-accent"
                        >
                          {project.name}
                        </Link>
                      </td>
                      <td className="px-4 py-3 font-mono text-[11px] text-ink-secondary max-w-[260px] truncate">
                        {project.directory}
                      </td>
                      <td className="px-4 py-3">
                        <Badge tone="accent">
                          <Cpu className="h-3 w-3" />
                          {project.targetArchitecture}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 text-ink-secondary">
                        {project.projectType} · {project.buildProfile}
                      </td>
                      <td className="px-4 py-3 font-mono tabular-nums">
                        {project.buildCount}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <Link
                            href={`/projects/${project.id}`}
                            className="inline-flex h-7 items-center gap-1 rounded-md border border-border-subtle px-2.5 text-xs font-medium text-ink hover:bg-elevated"
                          >
                            Open
                          </Link>
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => setDeleteTarget(project)}
                            aria-label={`Remove ${project.name}`}
                          >
                            <Trash2 className="h-3.5 w-3.5 text-ink-secondary" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      )}

      <ProjectFormModal
        open={formOpen}
        initialMode={formMode}
        onClose={() => setFormOpen(false)}
        onCreated={(created) => {
          setProjects((prev) => [created, ...prev]);
        }}
      />

      <Modal
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Remove Project Registration"
        description="This unregisters the project from QNXForge's SQLite workspace database. Your source files on disk are NOT deleted."
        footer={
          <>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setDeleteTarget(null)}
            >
              Cancel
            </Button>
            <Button
              variant="danger"
              size="sm"
              disabled={deleting}
              onClick={handleConfirmDelete}
            >
              {deleting ? "Removing..." : "Remove from QNXForge"}
            </Button>
          </>
        }
      >
        {deleteTarget ? (
          <p>
            Remove <strong className="text-ink">{deleteTarget.name}</strong> (
            <code className="font-mono text-ink">{deleteTarget.directory}</code>)
            from QNXForge?
          </p>
        ) : null}
      </Modal>
    </div>
  );
}
