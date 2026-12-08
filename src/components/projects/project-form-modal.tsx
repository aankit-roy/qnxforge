"use client";

import { useState, type FormEvent } from "react";
import {
  AlertCircle,
  CheckCircle2,
  FolderOpen,
  FolderSearch,
  Loader2,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import type {
  BuildProfile,
  ProjectDirectoryCheck,
  ProjectSummary,
  ProjectType,
  TargetArchitecture,
} from "@/types/project";

interface ProjectFormModalProps {
  open: boolean;
  initialMode?: "scaffold" | "import";
  onClose: () => void;
  onCreated: (project: ProjectSummary) => void;
}

function suggestDirectorySlug(name: string): string {
  const slug = name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return slug || "qnx-app";
}

export function ProjectFormModal({
  open,
  initialMode = "scaffold",
  onClose,
  onCreated,
}: ProjectFormModalProps) {
  const [modeOverride, setModeOverride] = useState<
    "scaffold" | "import" | null
  >(null);
  const mode = modeOverride ?? initialMode;
  const [name, setName] = useState("");
  const [directory, setDirectory] = useState("D:\\qnx-projects\\hello-qnx");
  const [directoryEdited, setDirectoryEdited] = useState(false);
  const [description, setDescription] = useState("");
  const [targetArchitecture, setTargetArchitecture] =
    useState<TargetArchitecture>("x86_64");
  const [projectType, setProjectType] = useState<ProjectType>("qnx-make");
  const [buildProfile, setBuildProfile] = useState<BuildProfile>("debug");
  const [language, setLanguage] = useState<"c" | "cpp">("c");

  const [browsingDir, setBrowsingDir] = useState(false);
  const [checkingDir, setCheckingDir] = useState(false);
  const [dirCheck, setDirCheck] = useState<ProjectDirectoryCheck | null>(null);
  const [dirCheckError, setDirCheckError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const handleClose = () => {
    setModeOverride(null);
    onClose();
  };

  const handleModeChange = (nextMode: "scaffold" | "import") => {
    setModeOverride(nextMode);
    setSubmitError(null);
    setDirCheck(null);
    setDirCheckError(null);
  };

  const handleNameChange = (value: string) => {
    setName(value);
    if (mode === "scaffold" && !directoryEdited) {
      setDirectory(`D:\\qnx-projects\\${suggestDirectorySlug(value)}`);
    }
  };

  const handleValidateDirectory = async () => {
    setCheckingDir(true);
    setDirCheck(null);
    setDirCheckError(null);
    try {
      const res = await fetch("/api/projects/validate-directory", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ directory }),
      });
      const data = await res.json();
      if (!res.ok) {
        setDirCheckError(data.error ?? "Directory validation failed.");
      } else {
        setDirCheck(data.inspection);
        if (data.inspection?.suggestedType) {
          setProjectType(data.inspection.suggestedType);
        }
      }
    } catch {
      setDirCheckError("Unable to reach validation endpoint.");
    } finally {
      setCheckingDir(false);
    }
  };

  const handleBrowseFolder = async () => {
    setBrowsingDir(true);
    setDirCheck(null);
    setDirCheckError(null);
    try {
      const res = await fetch("/api/projects/browse-directory", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          initialPath: directory.trim() || "D:\\qnx-projects",
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setDirCheckError(
          data.error ?? "Unable to open Windows folder picker."
        );
        return;
      }
      if (data.cancelled || !data.directory) {
        return;
      }

      setDirectoryEdited(true);
      setDirectory(data.directory);

      if (!name.trim()) {
        const folderName =
          data.directory.split(/[\\/]/).filter(Boolean).pop() ?? "";
        if (folderName) {
          setName(folderName);
        }
      }

      if (!data.validPath) {
        setDirCheckError(data.error ?? "Selected directory is restricted.");
      } else if (data.inspection) {
        setDirCheck(data.inspection);
        if (data.inspection.suggestedType) {
          setProjectType(data.inspection.suggestedType);
        }
      }
    } catch {
      setDirCheckError("Unable to reach Windows folder picker endpoint.");
    } finally {
      setBrowsingDir(false);
    }
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setSubmitting(true);
    setSubmitError(null);

    try {
      const res = await fetch("/api/projects", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode,
          name,
          directory,
          description,
          targetArchitecture,
          projectType,
          buildProfile,
          language,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setSubmitError(data.error ?? "Failed to register project.");
        return;
      }

      onCreated(data.project);
      setName("");
      setDescription("");
      setDirectoryEdited(false);
      setDirCheck(null);
      setDirCheckError(null);
      handleClose();
    } catch {
      setSubmitError("Network error while saving project.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={handleClose}
      title={
        mode === "scaffold"
          ? "➕ Create New QNX Project"
          : "📂 Import Existing QNX Project"
      }
      description={
        mode === "scaffold"
          ? "Scaffold a standalone QNX SDP 8.0 C/C++ project on disk and register it in SQLite."
          : "Browse or paste a local Windows 11 QNX project directory to validate and register it."
      }
      className="max-w-2xl"
    >
      <form onSubmit={handleSubmit} className="space-y-5">
        <div className="grid grid-cols-2 gap-2 rounded-xl border border-border-subtle bg-elevated/45 p-1">
          <button
            type="button"
            onClick={() => handleModeChange("scaffold")}
            className={`rounded-lg px-3.5 py-2 text-sm font-medium transition-colors cursor-pointer ${
              mode === "scaffold"
                ? "bg-surface text-ink shadow-xs border border-border-subtle"
                : "text-ink-secondary hover:text-ink"
            }`}
          >
            Create New QNX Project
          </button>
          <button
            type="button"
            onClick={() => handleModeChange("import")}
            className={`rounded-lg px-3.5 py-2 text-sm font-medium transition-colors cursor-pointer ${
              mode === "import"
                ? "bg-surface text-ink shadow-xs border border-border-subtle"
                : "text-ink-secondary hover:text-ink"
            }`}
          >
            Import Existing Directory
          </button>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <label className="space-y-1.5 sm:col-span-2">
            <span className="text-xs font-semibold text-ink">
              Project Name
            </span>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => handleNameChange(e.target.value)}
              placeholder="e.g. hello-qnx"
              className="h-10 w-full rounded-xl border border-border-subtle bg-canvas px-3.5 text-sm text-ink placeholder:text-ink-muted focus:border-accent focus:outline-none"
            />
          </label>

          <label className="space-y-1.5 sm:col-span-2">
            <span className="text-xs font-semibold text-ink">
              Project Directory (Windows Path)
            </span>
            <div className="flex flex-wrap gap-2">
              <input
                type="text"
                required
                value={directory}
                onChange={(e) => {
                  setDirectoryEdited(true);
                  setDirectory(e.target.value);
                  setDirCheck(null);
                  setDirCheckError(null);
                }}
                placeholder="D:\qnx-projects\hello-qnx"
                className="h-10 min-w-[220px] flex-1 rounded-xl border border-border-subtle bg-canvas px-3.5 font-mono text-sm text-ink placeholder:text-ink-muted focus:border-accent focus:outline-none"
              />
              <Button
                type="button"
                variant="secondary"
                size="md"
                onClick={handleBrowseFolder}
                disabled={browsingDir || checkingDir}
                title="Open Windows File Explorer folder picker (requires local agent)"
              >
                {browsingDir ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <FolderOpen className="h-4 w-4" />
                )}
                {browsingDir ? "Picking..." : "Browse"}
              </Button>
              <Button
                type="button"
                variant="outline"
                size="md"
                onClick={handleValidateDirectory}
                disabled={checkingDir || browsingDir || !directory.trim()}
              >
                {checkingDir ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <FolderSearch className="h-4 w-4" />
                )}
                Inspect
              </Button>
            </div>
          </label>

          <label className="space-y-1.5">
            <span className="text-xs font-semibold text-ink">
              Target Architecture
            </span>
            <select
              value={targetArchitecture}
              onChange={(e) =>
                setTargetArchitecture(e.target.value as TargetArchitecture)
              }
              className="h-10 w-full rounded-xl border border-border-subtle bg-canvas px-3 text-sm text-ink focus:border-accent focus:outline-none"
            >
              <option value="x86_64">x86_64 (gcc_ntox86_64)</option>
              <option value="aarch64le">aarch64le (gcc_ntoaarch64le)</option>
            </select>
          </label>

          <label className="space-y-1.5">
            <span className="text-xs font-semibold text-ink">
              Build Profile
            </span>
            <select
              value={buildProfile}
              onChange={(e) => setBuildProfile(e.target.value as BuildProfile)}
              className="h-10 w-full rounded-xl border border-border-subtle bg-canvas px-3 text-sm text-ink focus:border-accent focus:outline-none"
            >
              <option value="debug">debug (-g -O0 -Wall -Wextra)</option>
              <option value="release">release (-O2 -Wall)</option>
            </select>
          </label>

          {mode === "scaffold" ? (
            <label className="space-y-1.5 sm:col-span-2">
              <span className="text-xs font-semibold text-ink">
                Starter Language
              </span>
              <select
                value={language}
                onChange={(e) => setLanguage(e.target.value as "c" | "cpp")}
                className="h-10 w-full rounded-xl border border-border-subtle bg-canvas px-3 text-sm text-ink focus:border-accent focus:outline-none"
              >
                <option value="c">C (qcc + Makefile)</option>
                <option value="cpp">C++ (q++ + Makefile)</option>
              </select>
            </label>
          ) : (
            <label className="space-y-1.5 sm:col-span-2">
              <span className="text-xs font-semibold text-ink">
                Project Type
              </span>
              <select
                value={projectType}
                onChange={(e) => setProjectType(e.target.value as ProjectType)}
                className="h-10 w-full rounded-xl border border-border-subtle bg-canvas px-3 text-sm text-ink focus:border-accent focus:outline-none"
              >
                <option value="qnx-make">QNX Make (Makefile / common.mk)</option>
                <option value="qcc-direct">Direct qcc / q++ Sources</option>
                <option value="cmake">CMake Project</option>
              </select>
            </label>
          )}

          <label className="space-y-1.5 sm:col-span-2">
            <span className="text-xs font-semibold text-ink">
              Description (optional)
            </span>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Short summary of this QNX target application or service..."
              className="w-full rounded-xl border border-border-subtle bg-canvas px-3.5 py-2.5 text-sm text-ink placeholder:text-ink-muted focus:border-accent focus:outline-none"
            />
          </label>
        </div>

        {dirCheckError ? (
          <div className="flex items-start gap-2.5 rounded-xl border border-error/30 bg-error/10 p-3 text-sm text-error">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{dirCheckError}</span>
          </div>
        ) : null}

        {dirCheck ? (
          <div
            className={`space-y-1.5 rounded-xl border p-3.5 text-sm ${
              dirCheck.isValidCandidate
                ? "border-success/30 bg-success/10 text-ink"
                : "border-warning/30 bg-warning/10 text-ink"
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="flex items-center gap-2 font-medium">
                {dirCheck.isValidCandidate ? (
                  <CheckCircle2 className="h-4.5 w-4.5 text-success" />
                ) : (
                  <AlertCircle className="h-4.5 w-4.5 text-warning" />
                )}
                {dirCheck.exists
                  ? dirCheck.isValidCandidate
                    ? "✅ Valid QNX project structure detected"
                    : "⚠️ Directory needs QNX project files"
                  : mode === "scaffold"
                  ? "📁 New directory will be created on disk"
                  : "❌ Directory does not exist on disk"}
              </span>
              {dirCheck.suggestedType ? (
                <Badge tone="accent">{dirCheck.suggestedType}</Badge>
              ) : null}
            </div>
            {dirCheck.warning && !(mode === "scaffold" && !dirCheck.exists) ? (
              <p className="text-xs text-ink-secondary">{dirCheck.warning}</p>
            ) : null}
          </div>
        ) : null}

        {mode === "scaffold" ? (
          <div className="rounded-xl border border-border-subtle bg-elevated/40 px-4 py-3 text-xs text-ink-secondary">
            Creates <code className="font-mono text-ink">Makefile</code> and{" "}
            <code className="font-mono text-ink">
              src/{language === "cpp" ? "main.cpp" : "main.c"}
            </code>{" "}
            configured for QNX SDP 8.0 (<code className="font-mono text-ink">{targetArchitecture}</code>).
            Existing files are never overwritten.
          </div>
        ) : null}

        {submitError ? (
          <div className="flex items-start gap-2.5 rounded-xl border border-error/30 bg-error/10 p-3 text-sm text-error">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{submitError}</span>
          </div>
        ) : null}

        <div className="flex items-center justify-end gap-2.5 border-t border-border-subtle pt-4">
          <Button
            type="button"
            variant="ghost"
            size="md"
            onClick={handleClose}
          >
            Cancel
          </Button>
          <Button type="submit" variant="primary" size="md" disabled={submitting}>
            {submitting ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : null}
            {submitting
              ? "Saving..."
              : mode === "scaffold"
              ? "Create & Register Project"
              : "Register Project"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
