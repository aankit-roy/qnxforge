"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Activity,
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  ChevronRight,
  Cpu,
  FileCode2,
  Folder,
  FolderOpen,
  Hammer,
  History,
  RefreshCw,
  SlidersHorizontal,
  Stethoscope,
  Trash2,
} from "lucide-react";
import { BuildStatusBadge } from "@/components/builds/build-status-badge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Modal } from "@/components/ui/modal";
import { Skeleton } from "@/components/ui/skeleton";
import type { ProjectDetail, ProjectFileNode } from "@/types/project";
import { MonacoCodeViewer } from "./monaco-code-viewer";

type DetailTab =
  | "overview"
  | "files"
  | "config"
  | "history"
  | "diagnostics"
  | "activity";

const TABS: { id: DetailTab; label: string; icon: typeof Cpu }[] = [
  { id: "overview", label: "Overview", icon: Cpu },
  { id: "files", label: "Project Files", icon: FileCode2 },
  { id: "config", label: "Build Configuration", icon: SlidersHorizontal },
  { id: "history", label: "Build History", icon: History },
  { id: "diagnostics", label: "Diagnostics", icon: Stethoscope },
  { id: "activity", label: "Recent Activity", icon: Activity },
];

function FileTreeList({
  nodes,
  selectedPath,
  onSelectFile,
  depth = 0,
}: {
  nodes: ProjectFileNode[];
  selectedPath: string | null;
  onSelectFile: (relativePath: string) => void;
  depth?: number;
}) {
  return (
    <ul className="space-y-1">
      {nodes.map((node) => {
        if (node.kind === "directory") {
          return (
            <li key={node.relativePath}>
              <div
                className="flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-sm font-medium text-ink-secondary"
                style={{ paddingLeft: `${depth * 14 + 10}px` }}
              >
                <Folder className="h-4 w-4 shrink-0 text-accent" />
                <span className="truncate">{node.name}</span>
              </div>
              {node.children && node.children.length > 0 ? (
                <FileTreeList
                  nodes={node.children}
                  selectedPath={selectedPath}
                  onSelectFile={onSelectFile}
                  depth={depth + 1}
                />
              ) : null}
            </li>
          );
        }

        const active = selectedPath === node.relativePath;
        return (
          <li key={node.relativePath}>
            <button
              type="button"
              onClick={() => onSelectFile(node.relativePath)}
              style={{ paddingLeft: `${depth * 14 + 10}px` }}
              className={`flex w-full items-center gap-2 rounded-lg py-1.5 pr-2.5 text-left text-sm transition-colors cursor-pointer ${
                active
                  ? "bg-accent/15 text-accent font-medium"
                  : "text-ink-secondary hover:bg-elevated/75 hover:text-ink"
              }`}
            >
              <FileCode2 className="h-4 w-4 shrink-0" />
              <span className="truncate">{node.name}</span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}

function findFirstFile(nodes: ProjectFileNode[]): string | null {
  for (const node of nodes) {
    if (node.kind === "file") {
      return node.relativePath;
    }
    if (node.children) {
      const nested = findFirstFile(node.children);
      if (nested) {
        return nested;
      }
    }
  }
  return null;
}

export function ProjectDetailView({ projectId }: { projectId: string }) {
  const router = useRouter();
  const [project, setProject] = useState<ProjectDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<DetailTab>("overview");

  const [filesTree, setFilesTree] = useState<ProjectFileNode[]>([]);
  const [filesLoading, setFilesLoading] = useState(false);
  const [selectedFile, setSelectedFile] = useState<string | null>(null);
  const [fileContent, setFileContent] = useState<string>("");
  const [fileError, setFileError] = useState<string | null>(null);
  const [fileContentLoading, setFileContentLoading] = useState(false);

  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const loadProject = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/projects/${projectId}`, {
        cache: "no-store",
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Project could not be loaded.");
        return;
      }
      setProject(data.project);
    } catch {
      setError("Unable to reach project detail API.");
    } finally {
      setLoading(false);
    }
  }, [projectId]);

  const handleSelectFile = useCallback(
    async (relativePath: string) => {
      setSelectedFile(relativePath);
      setFileContentLoading(true);
      setFileError(null);
      try {
        const res = await fetch(
          `/api/projects/${projectId}/files?path=${encodeURIComponent(relativePath)}`,
          { cache: "no-store" }
        );
        const data = await res.json();
        if (!res.ok) {
          setFileError(data.error ?? "Unable to read file.");
          setFileContent("");
          return;
        }
        setFileContent(data.file?.content ?? "");
      } catch {
        setFileError("Failed to fetch file content.");
      } finally {
        setFileContentLoading(false);
      }
    },
    [projectId]
  );

  const loadFilesTree = useCallback(async () => {
    setFilesLoading(true);
    try {
      const res = await fetch(`/api/projects/${projectId}/files`, {
        cache: "no-store",
      });
      const data = await res.json();
      if (res.ok) {
        const tree: ProjectFileNode[] = data.files ?? [];
        setFilesTree(tree);
        const first = findFirstFile(tree);
        if (first) {
          void handleSelectFile(first);
        }
      }
    } finally {
      setFilesLoading(false);
    }
  }, [projectId, handleSelectFile]);

  useEffect(() => {
    let active = true;
    fetch(`/api/projects/${projectId}`, { cache: "no-store" })
      .then(async (res) => {
        const data = await res.json();
        if (!active) return;
        if (!res.ok) {
          setError(data.error ?? "Project could not be loaded.");
          return;
        }
        setProject(data.project);
      })
      .catch(() => {
        if (active) {
          setError("Unable to reach project detail API.");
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
  }, [projectId]);

  useEffect(() => {
    if (activeTab !== "files" || filesTree.length > 0 || filesLoading) {
      return;
    }
    let active = true;
    fetch(`/api/projects/${projectId}/files`, { cache: "no-store" })
      .then(async (res) => {
        const data = await res.json();
        if (!active || !res.ok) return;
        const tree: ProjectFileNode[] = data.files ?? [];
        setFilesTree(tree);
        const first = findFirstFile(tree);
        if (first) {
          void handleSelectFile(first);
        }
      })
      .catch(() => {
        // Ignore transient tree load errors
      });
    return () => {
      active = false;
    };
  }, [activeTab, filesTree.length, filesLoading, projectId, handleSelectFile]);

  const handleDelete = async () => {
    setDeleting(true);
    try {
      const res = await fetch(`/api/projects/${projectId}`, {
        method: "DELETE",
      });
      if (res.ok) {
        router.push("/projects");
      }
    } finally {
      setDeleting(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-5">
        <Skeleton className="h-28 w-full rounded-2xl" />
        <Skeleton className="h-84 w-full rounded-2xl" />
      </div>
    );
  }

  if (error || !project) {
    return (
      <Card>
        <CardContent className="p-6">
          <EmptyState
            icon={AlertCircle}
            title="Project not found"
            description={error ?? "The requested project record does not exist."}
            actions={
              <Link
                href="/projects"
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border-subtle px-4 text-sm font-medium text-ink hover:bg-elevated"
              >
                <ArrowLeft className="h-4 w-4" />
                Back to Projects
              </Link>
            }
          />
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-7">
      {/* Breadcrumb & Project Header */}
      <div className="space-y-4 rounded-2xl border border-border-subtle bg-surface p-6 shadow-[var(--shadow-card)]">
        <div className="flex items-center gap-1.5 text-sm text-ink-secondary">
          <Link href="/projects" className="hover:text-ink">
            📁 Projects
          </Link>
          <ChevronRight className="h-4 w-4" />
          <span className="font-semibold text-ink">{project.name}</span>
        </div>

        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="space-y-2 min-w-0">
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="text-2xl font-bold tracking-tight text-ink">
                📦 {project.name}
              </h1>
              <Badge tone="accent">{project.targetArchitecture}</Badge>
              <Badge tone="neutral">{project.projectType}</Badge>
              <Badge tone="neutral">{project.buildProfile}</Badge>
            </div>
            <p className="truncate font-mono text-sm text-ink-secondary">
              {project.directory}
            </p>
            {project.description ? (
              <p className="text-sm text-ink-secondary">{project.description}</p>
            ) : null}
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <Button variant="outline" size="sm" onClick={loadProject}>
              <RefreshCw className="h-3.5 w-3.5" />
              Refresh
            </Button>
            <Link
              href="/build-center"
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-accent px-4 text-sm font-medium text-white hover:bg-accent-hover transition-colors"
            >
              <Hammer className="h-4 w-4" />
              ⚡ Build Center
            </Link>
            <Button
              variant="danger"
              size="sm"
              onClick={() => setDeleteOpen(true)}
            >
              <Trash2 className="h-3.5 w-3.5" />
              Remove
            </Button>
          </div>
        </div>

        {/* Tabs */}
        <div className="flex flex-wrap gap-1.5 border-t border-border-subtle pt-4">
          {TABS.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-sm font-medium transition-colors cursor-pointer ${
                  active
                    ? "bg-accent/14 text-accent border border-accent/25"
                    : "text-ink-secondary hover:bg-elevated/75 hover:text-ink border border-transparent"
                }`}
              >
                <Icon className="h-4 w-4" />
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Tab Content */}
      {activeTab === "overview" ? (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle>Directory Verification</CardTitle>
              <Badge
                tone={
                  project.directoryCheck.isValidCandidate ? "success" : "warning"
                }
              >
                {project.directoryCheck.exists
                  ? "✅ Accessible"
                  : "❌ Missing on Disk"}
              </Badge>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              {[
                {
                  label: "Directory Exists",
                  ok: project.directoryCheck.exists,
                },
                {
                  label: "Makefile Detected",
                  ok: project.directoryCheck.hasMakefile,
                },
                {
                  label: "common.mk Detected",
                  ok: project.directoryCheck.hasCommonMk,
                },
                {
                  label: "C/C++ Source Files Detected",
                  ok: project.directoryCheck.hasSourceFiles,
                },
              ].map((item) => (
                <div
                  key={item.label}
                  className="flex items-center justify-between rounded-xl border border-border-subtle bg-elevated/35 px-4 py-3"
                >
                  <span className="text-ink">{item.label}</span>
                  <span className="flex items-center gap-1.5 font-medium">
                    {item.ok ? (
                      <>
                        <CheckCircle2 className="h-4 w-4 text-success" />
                        <span className="text-success">Yes</span>
                      </>
                    ) : (
                      <span className="text-ink-secondary">No</span>
                    )}
                  </span>
                </div>
              ))}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Workspace Summary</CardTitle>
              <CardDescription>Persisted SQLite project metadata</CardDescription>
            </CardHeader>
            <CardContent className="grid grid-cols-2 gap-4 text-sm">
              <div className="rounded-xl border border-border-subtle bg-elevated/35 p-4">
                <div className="text-xs text-ink-secondary">Recorded Builds</div>
                <div className="mt-1 text-2xl font-bold tabular-nums text-ink">
                  {project.buildCount}
                </div>
              </div>
              <div className="rounded-xl border border-border-subtle bg-elevated/35 p-4">
                <div className="text-xs text-ink-secondary">
                  Target Architecture
                </div>
                <div className="mt-1 font-mono text-lg font-semibold text-ink">
                  {project.targetArchitecture}
                </div>
              </div>
              <div className="rounded-xl border border-border-subtle bg-elevated/35 p-4 col-span-2">
                <div className="text-xs text-ink-secondary">
                  Last Build Status
                </div>
                <div className="mt-2 font-medium text-ink">
                  {project.lastBuild ? (
                    <div className="flex items-center gap-3">
                      <BuildStatusBadge status={project.lastBuild.status} />
                      <span className="font-mono text-sm text-ink-secondary">
                        exit {project.lastBuild.exitCode ?? "—"}
                      </span>
                    </div>
                  ) : (
                    "No builds executed yet"
                  )}
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      ) : null}

      {activeTab === "files" ? (
        <Card>
          <CardHeader>
            <div className="space-y-1">
              <CardTitle>Project Files</CardTitle>
              <CardDescription>
                Read-only file explorer strictly scoped to {project.directory}
              </CardDescription>
            </div>
            <Button variant="outline" size="sm" onClick={loadFilesTree}>
              <RefreshCw className="h-3.5 w-3.5" />
              Reload Tree
            </Button>
          </CardHeader>
          <CardContent>
            {filesLoading ? (
              <Skeleton className="h-80 w-full" />
            ) : filesTree.length === 0 ? (
              <EmptyState
                icon={FolderOpen}
                title="No readable files found"
                description="Verify that the registered Windows directory exists and contains source or build files."
              />
            ) : (
              <div className="grid grid-cols-1 gap-5 lg:grid-cols-4">
                <div className="max-h-[520px] overflow-y-auto rounded-xl border border-border-subtle bg-elevated/30 p-3 lg:col-span-1">
                  <FileTreeList
                    nodes={filesTree}
                    selectedPath={selectedFile}
                    onSelectFile={(p) => void handleSelectFile(p)}
                  />
                </div>
                <div className="space-y-3 lg:col-span-3">
                  <div className="flex items-center justify-between rounded-xl border border-border-subtle bg-elevated/35 px-4 py-2 text-sm">
                    <span className="font-mono text-ink">
                      {selectedFile ?? "Select a file"}
                    </span>
                    <Badge tone="neutral">Read-Only Inspector</Badge>
                  </div>
                  {fileContentLoading ? (
                    <Skeleton className="h-[520px] w-full" />
                  ) : fileError ? (
                    <EmptyState
                      icon={AlertCircle}
                      title="Cannot preview file"
                      description={fileError}
                    />
                  ) : selectedFile ? (
                    <MonacoCodeViewer
                      filePath={selectedFile}
                      content={fileContent}
                      height="520px"
                    />
                  ) : null}
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      ) : null}

      {activeTab === "config" ? (
        <Card>
          <CardHeader>
            <div className="space-y-1">
              <CardTitle>Build Configuration</CardTitle>
              <CardDescription>
                Stored QNX compiler target and flag configuration snapshot
              </CardDescription>
            </div>
            <Link
              href="/configuration"
              className="text-sm font-medium text-accent hover:underline"
            >
              Open Configuration Validator →
            </Link>
          </CardHeader>
          <CardContent>
            <MonacoCodeViewer
              filePath="qnxforge.config.json"
              content={project.configurationJson}
              height="340px"
            />
          </CardContent>
        </Card>
      ) : null}

      {activeTab === "history" ? (
        <Card>
          <CardHeader>
            <CardTitle>Project Build History</CardTitle>
          </CardHeader>
          <CardContent>
            {project.recentBuilds.length === 0 ? (
              <EmptyState
                icon={Hammer}
                title="No builds recorded for this project"
                description="Run a build in Build Center to persist exit codes, durations, and logs."
              />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-border-subtle text-xs font-semibold uppercase text-ink-secondary">
                      <th className="py-3 pr-4">Status</th>
                      <th className="py-3 pr-4">Profile</th>
                      <th className="py-3 pr-4">Exit Code</th>
                      <th className="py-3 pr-4">Started</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border-subtle">
                    {project.recentBuilds.map((build) => (
                      <tr key={build.id}>
                        <td className="py-3 pr-4 font-medium">
                          <BuildStatusBadge status={build.status} />
                        </td>
                        <td className="py-3 pr-4">{build.buildProfile}</td>
                        <td className="py-3 pr-4 font-mono">
                          {build.exitCode ?? "—"}
                        </td>
                        <td className="py-3 pr-4 font-mono text-xs text-ink-secondary">
                          {build.startedAt}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>
      ) : null}

      {activeTab === "diagnostics" ? (
        <Card>
          <CardHeader>
            <CardTitle>Project Diagnostics</CardTitle>
          </CardHeader>
          <CardContent>
            {project.recentDiagnostics.length === 0 ? (
              <EmptyState
                icon={Stethoscope}
                title="No compiler diagnostics recorded"
                description="Parsed qcc errors, warnings, and missing-header findings will populate here after a build runs."
              />
            ) : (
              <ul className="space-y-2.5 text-sm">
                {project.recentDiagnostics.map((d) => (
                  <li
                    key={d.id}
                    className="rounded-xl border border-border-subtle bg-elevated/40 p-4"
                  >
                    <span className="font-semibold">{d.severity}:</span>{" "}
                    {d.message}
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      ) : null}

      {activeTab === "activity" ? (
        <Card>
          <CardHeader>
            <CardTitle>Recent Activity</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            <div className="flex items-center justify-between rounded-xl border border-border-subtle bg-elevated/35 px-4 py-3">
              <span className="text-ink">
                Project registered in QNXForge SQLite workspace
              </span>
              <span className="font-mono text-xs text-ink-secondary">
                {project.createdAt}
              </span>
            </div>
            <div className="flex items-center justify-between rounded-xl border border-border-subtle bg-elevated/35 px-4 py-3">
              <span className="text-ink">Last metadata update</span>
              <span className="font-mono text-xs text-ink-secondary">
                {project.updatedAt}
              </span>
            </div>
          </CardContent>
        </Card>
      ) : null}

      <Modal
        open={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        title="Remove Project Registration"
        description="Unregisters the project from QNXForge SQLite. Files on disk are preserved."
        footer={
          <>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setDeleteOpen(false)}
            >
              Cancel
            </Button>
            <Button
              variant="danger"
              size="sm"
              disabled={deleting}
              onClick={handleDelete}
            >
              {deleting ? "Removing..." : "Remove"}
            </Button>
          </>
        }
      >
        <p>
          Confirm removing <strong className="text-ink">{project.name}</strong>{" "}
          from QNXForge?
        </p>
      </Modal>
    </div>
  );
}
