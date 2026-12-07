"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowDownToLine,
  Check,
  Clock,
  Copy,
  Download,
  Search,
  Terminal,
  Trash2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import type { BuildLogLine } from "@/types/build";

interface CompilerTerminalViewerProps {
  buildId: string | null;
  logs: BuildLogLine[];
  isRunning?: boolean;
  onClearView?: () => void;
}

function formatTimeOnly(iso: string): string {
  const idx = iso.indexOf("T");
  if (idx === -1) return iso;
  return iso.slice(idx + 1, idx + 13);
}

function classifyLineStyle(line: BuildLogLine): {
  rowClass: string;
  tagClass: string;
  tagText: string;
} {
  const lower = line.text.toLowerCase();
  const isError =
    line.stream !== "system" &&
    (/\b(fatal error|error):/.test(lower) ||
      lower.includes("undefined reference to") ||
      lower.includes("cannot find -l") ||
      lower.startsWith("make: ***"));
  const isWarning = line.stream !== "system" && /\bwarning:/.test(lower);

  if (isError) {
    return {
      rowClass: "bg-red-500/12 text-red-200 border-l-2 border-red-500",
      tagClass: "text-red-400",
      tagText: "ERR",
    };
  }
  if (isWarning) {
    return {
      rowClass: "bg-amber-500/10 text-amber-100 border-l-2 border-amber-400",
      tagClass: "text-amber-400",
      tagText: "WRN",
    };
  }
  if (line.stream === "stderr") {
    return {
      rowClass: "text-rose-200/90 border-l-2 border-rose-400/50",
      tagClass: "text-rose-400",
      tagText: "STDERR",
    };
  }
  if (line.stream === "system") {
    return {
      rowClass: "text-indigo-300/90 border-l-2 border-indigo-400/40",
      tagClass: "text-indigo-400",
      tagText: "AGENT",
    };
  }
  return {
    rowClass: "text-slate-200 border-l-2 border-transparent",
    tagClass: "text-emerald-400/80",
    tagText: "STDOUT",
  };
}

export function CompilerTerminalViewer({
  buildId,
  logs,
  isRunning = false,
  onClearView,
}: CompilerTerminalViewerProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [showTimestamps, setShowTimestamps] = useState(true);
  const [autoScroll, setAutoScroll] = useState(true);
  const [copied, setCopied] = useState(false);

  const viewportRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!autoScroll || !viewportRef.current) {
      return;
    }
    viewportRef.current.scrollTop = viewportRef.current.scrollHeight;
  }, [logs.length, autoScroll]);

  const query = searchQuery.trim().toLowerCase();
  const matchCount = useMemo(() => {
    if (!query) return 0;
    return logs.filter((line) => line.text.toLowerCase().includes(query)).length;
  }, [logs, query]);

  const handleCopy = async () => {
    const content = logs
      .map(
        (l) =>
          `${showTimestamps ? `[${l.timestamp}] ` : ""}[${l.stream.toUpperCase()}] ${l.text}`
      )
      .join("\n");
    try {
      await navigator.clipboard.writeText(content);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard failures
    }
  };

  return (
    <div className="overflow-hidden rounded-xl border border-border-subtle bg-terminal text-slate-100 shadow-[var(--shadow-card)]">
      {/* Terminal Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 bg-slate-950/80 px-3.5 py-2.5">
        <div className="flex items-center gap-2 text-xs">
          <Terminal className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
          <span className="font-medium text-slate-200">Compiler Output</span>
          <span className="rounded bg-slate-800/90 px-1.5 py-0.5 font-mono text-[11px] text-slate-300 tabular-nums">
            {logs.length} lines
          </span>
          {isRunning ? (
            <span className="inline-flex items-center gap-1.5 text-[11px] text-emerald-400">
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-400" />
              Streaming
            </span>
          ) : null}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <div className="relative">
            <Search
              className="pointer-events-none absolute left-2.5 top-1/2 h-3 w-3 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search output..."
              aria-label="Search compiler output"
              className="h-7 w-40 rounded-md border border-slate-700 bg-slate-900 pl-7 pr-2 text-[11px] text-slate-100 placeholder:text-slate-500 focus:border-accent focus:outline-none sm:w-48"
            />
          </div>
          {query ? (
            <span className="font-mono text-[11px] text-amber-300 tabular-nums">
              {matchCount} match{matchCount === 1 ? "" : "es"}
            </span>
          ) : null}

          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => setShowTimestamps((p) => !p)}
            aria-pressed={showTimestamps}
            className="h-7 border border-slate-700/80 bg-slate-900/70 text-slate-200 hover:bg-slate-800 hover:text-white"
          >
            <Clock className="h-3 w-3" />
            <span className="hidden sm:inline">Time</span>
          </Button>

          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => setAutoScroll((p) => !p)}
            aria-pressed={autoScroll}
            className={`h-7 border ${
              autoScroll
                ? "border-accent/50 bg-accent/20 text-white"
                : "border-slate-700/80 bg-slate-900/70 text-slate-300"
            } hover:bg-slate-800 hover:text-white`}
          >
            <ArrowDownToLine className="h-3 w-3" />
            <span className="hidden sm:inline">Auto-scroll</span>
          </Button>

          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={handleCopy}
            disabled={logs.length === 0}
            className="h-7 border border-slate-700/80 bg-slate-900/70 text-slate-200 hover:bg-slate-800 hover:text-white"
          >
            {copied ? (
              <Check className="h-3 w-3 text-emerald-400" />
            ) : (
              <Copy className="h-3 w-3" />
            )}
            <span className="hidden sm:inline">
              {copied ? "Copied" : "Copy"}
            </span>
          </Button>

          {buildId ? (
            <a
              href={`/api/builds/${encodeURIComponent(buildId)}/download`}
              className="inline-flex h-7 items-center gap-1.5 rounded-md border border-slate-700/80 bg-slate-900/70 px-2.5 text-xs font-medium text-slate-200 hover:bg-slate-800 hover:text-white transition-colors"
            >
              <Download className="h-3 w-3" />
              <span className="hidden sm:inline">Download</span>
            </a>
          ) : null}

          {onClearView ? (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={onClearView}
              disabled={logs.length === 0}
              className="h-7 border border-slate-700/80 bg-slate-900/70 text-slate-300 hover:bg-slate-800 hover:text-white"
            >
              <Trash2 className="h-3 w-3" />
              <span className="hidden sm:inline">Clear</span>
            </Button>
          ) : null}
        </div>
      </div>

      {/* Terminal Stream Body */}
      <div
        ref={viewportRef}
        className="h-[420px] overflow-y-auto overflow-x-auto p-3 font-mono text-[12px] leading-5"
      >
        {logs.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center text-center text-slate-400">
            <Terminal className="mb-2 h-6 w-6 text-slate-500" />
            <p className="text-xs font-medium text-slate-300">
              Awaiting compiler output
            </p>
            <p className="mt-1 max-w-md text-[11px] text-slate-500">
              Start a build to capture real stdout and stderr directly from your
              local QNX SDP 8.0 toolchain.
            </p>
          </div>
        ) : (
          <div className="space-y-0.5">
            {logs.map((line) => {
              const style = classifyLineStyle(line);
              const matchesSearch =
                Boolean(query) && line.text.toLowerCase().includes(query);

              return (
                <div
                  key={line.seq}
                  className={`flex items-start gap-2.5 rounded-xs px-2 py-0.5 whitespace-pre-wrap break-all ${
                    style.rowClass
                  } ${matchesSearch ? "ring-1 ring-amber-400/70 bg-amber-500/15" : ""}`}
                >
                  <span className="w-7 shrink-0 select-none text-right text-[10px] text-slate-500 tabular-nums">
                    {line.seq}
                  </span>
                  {showTimestamps ? (
                    <span className="shrink-0 select-none text-[10px] text-slate-500 tabular-nums">
                      {formatTimeOnly(line.timestamp)}
                    </span>
                  ) : null}
                  <span
                    className={`w-12 shrink-0 select-none text-[10px] font-semibold ${style.tagClass}`}
                  >
                    {style.tagText}
                  </span>
                  <span className="min-w-0 flex-1">{line.text || " "}</span>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
