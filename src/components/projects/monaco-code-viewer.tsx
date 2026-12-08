"use client";

import { useEffect, useRef } from "react";
import dynamic from "next/dynamic";
import type { OnMount } from "@monaco-editor/react";
import { useTheme } from "@/components/theme/theme-provider";
import { Skeleton } from "@/components/ui/skeleton";

const MonacoEditor = dynamic(() => import("@monaco-editor/react"), {
  ssr: false,
  loading: () => (
    <div className="flex h-full min-h-[320px] flex-col gap-2 p-4">
      <Skeleton className="h-4 w-1/3" />
      <Skeleton className="h-4 w-2/3" />
      <Skeleton className="h-4 w-1/2" />
      <Skeleton className="h-4 w-3/4" />
    </div>
  ),
});

function detectMonacoLanguage(filePath: string): string {
  const lower = filePath.toLowerCase();
  const base = lower.split(/[\\/]/).pop() ?? lower;
  if (base === "makefile" || base === "gnumakefile" || lower.endsWith(".mk")) {
    return "makefile";
  }
  if (lower.endsWith(".c") || lower.endsWith(".h")) {
    return "c";
  }
  if (
    lower.endsWith(".cpp") ||
    lower.endsWith(".cc") ||
    lower.endsWith(".cxx") ||
    lower.endsWith(".hpp") ||
    lower.endsWith(".hh")
  ) {
    return "cpp";
  }
  if (lower.endsWith(".json")) {
    return "json";
  }
  if (lower.endsWith(".md")) {
    return "markdown";
  }
  if (lower.endsWith(".sh")) {
    return "shell";
  }
  if (lower.endsWith(".bat") || lower.endsWith(".cmd")) {
    return "bat";
  }
  if (lower.endsWith(".yml") || lower.endsWith(".yaml")) {
    return "yaml";
  }
  if (lower.endsWith(".xml")) {
    return "xml";
  }
  return "plaintext";
}

export function MonacoCodeViewer({
  filePath,
  content,
  height = "460px",
  highlightLine = null,
}: {
  filePath: string;
  content: string;
  height?: string;
  highlightLine?: number | null;
}) {
  const { resolvedTheme } = useTheme();
  const editorRef = useRef<Parameters<OnMount>[0] | null>(null);

  const handleMount: OnMount = (editor) => {
    editorRef.current = editor;
    if (highlightLine && highlightLine > 0) {
      editor.revealLineInCenter(highlightLine);
      editor.setPosition({ lineNumber: highlightLine, column: 1 });
    }
  };

  useEffect(() => {
    const editor = editorRef.current;
    if (editor && highlightLine && highlightLine > 0) {
      editor.revealLineInCenter(highlightLine);
      editor.setPosition({ lineNumber: highlightLine, column: 1 });
    }
  }, [highlightLine, filePath, content]);

  return (
    <div className="overflow-hidden rounded-lg border border-border-subtle">
      <MonacoEditor
        height={height}
        language={detectMonacoLanguage(filePath)}
        value={content}
        theme={resolvedTheme === "dark" ? "vs-dark" : "light"}
        onMount={handleMount}
        options={{
          readOnly: true,
          minimap: { enabled: false },
          fontSize: 13,
          fontFamily: "var(--font-geist-mono), Consolas, monospace",
          scrollBeyondLastLine: false,
          wordWrap: "off",
          automaticLayout: true,
          padding: { top: 12, bottom: 12 },
        }}
      />
    </div>
  );
}
