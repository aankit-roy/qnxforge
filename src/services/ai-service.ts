import { prisma } from "@/lib/database/prisma";
import { readDiagnosticSourceFile } from "@/services/diagnostic-service";
import type { DiagnosticExplanationResult } from "@/types/diagnostics";

function buildRuleBasedAnalysis(diagnostic: {
  category: string;
  message: string;
  filePath: string | null;
  line: number | null;
}) {
  const msg = diagnostic.message.toLowerCase();

  switch (diagnostic.category) {
    case "Missing Header":
    case "Include Path Problem":
      return {
        meaning:
          "The QNX compiler preprocessor could not locate an included header file.",
        possibleRootCause:
          "Header filename typo, missing -I include search path, or using a Linux-only header not provided in QNX SDP 8.0 target/qnx/usr/include.",
        troubleshootingSteps: [
          "Verify the exact header path under QNX_TARGET/usr/include or your project include directories.",
          "Check for Linux-specific headers (e.g. <linux/...>) that require QNX Neutrino POSIX/QNX equivalents.",
          "Add the required -I<dir> flag in your Makefile or project configuration.",
        ],
      };

    case "Undefined Reference":
    case "Missing Dependency":
      return {
        meaning:
          "Compilation succeeded, but the QNX linker (ld) could not resolve a referenced symbol or library.",
        possibleRootCause:
          "Missing -l<library> flag (for example -lsocket for networking APIs on QNX Neutrino), missing source object in SRCS, or library link order.",
        troubleshootingSteps: [
          "Confirm the source or library defining the missing symbol is included in the link step.",
          "On QNX SDP 8.0, socket APIs require -lsocket (unlike Linux glibc).",
          "Check -L library search directories for your selected target architecture (x86_64 or aarch64le).",
        ],
      };

    case "Unsupported Compiler Option":
      return {
        meaning:
          "The qcc compiler driver rejected an option or target variant passed on the command line.",
        possibleRootCause:
          "Invalid -V target variant, compiler flag incompatible with GCC 12.2.0 / qcc, or host-specific flag passed directly to qcc.",
        troubleshootingSteps: [
          "Run qcc -V in QNX Environment to verify exact target names (e.g. 12.2.0,gcc_ntox86_64).",
          "Check the Compiler Reference (/compiler) for verified QNXForge flags.",
        ],
      };

    case "Configuration Issue":
    case "Build Rule Error":
      return {
        meaning:
          "The build tool or Makefile failed due to missing targets, environment variables, or project configuration.",
        possibleRootCause:
          "QNX_HOST / QNX_TARGET misconfiguration, missing Makefile rule, or upstream compilation error aborting make.",
        troubleshootingSteps: [
          "Run Configuration Validator (/configuration) against this project.",
          "Inspect earlier compiler error lines above the make failure message.",
        ],
      };

    default:
      if (msg.includes("expected") || msg.includes("undeclared")) {
        return {
          meaning:
            "The C/C++ parser encountered a syntax error or an undeclared identifier during compilation.",
          possibleRootCause:
            "Missing semicolon/brace, misspelled symbol name, or missing header declaration.",
          troubleshootingSteps: [
            `Inspect ${diagnostic.filePath ?? "the source file"}${diagnostic.line ? ` around line ${diagnostic.line}` : ""}.`,
            "Check declarations and #include directives above the reported line.",
          ],
        };
      }
      return {
        meaning:
          "The QNX compiler reported a compilation diagnostic during translation.",
        possibleRootCause:
          "Type mismatch, syntax issue, or strict warning promoted to error (-Werror).",
        troubleshootingSteps: [
          `Review ${diagnostic.filePath ?? "the affected file"}${diagnostic.line ? ` at line ${diagnostic.line}` : ""}.`,
          "Verify types, signatures, and compiler flags (-Wall / -Wextra / -Werror).",
        ],
      };
  }
}

async function queryOptionalAiProvider(prompt: string): Promise<{
  configured: boolean;
  provider: string;
  summary: string;
  meaning: string | null;
  rootCause: string | null;
  troubleshootingSteps: string[];
  exampleCorrection: string | null;
  note: string;
}> {
  const openAiKey = process.env.OPENAI_API_KEY?.trim();
  const geminiKey = process.env.GEMINI_API_KEY?.trim();

  if (!openAiKey && !geminiKey) {
    return {
      configured: false,
      provider: "none",
      summary:
        "No external AI provider API key (OPENAI_API_KEY or GEMINI_API_KEY) is configured on the server.",
      meaning: null,
      rootCause: null,
      troubleshootingSteps: [],
      exampleCorrection: null,
      note: "Confirmed compiler findings and deterministic QNX rule-based analysis above come directly from your real build output. Add OPENAI_API_KEY or GEMINI_API_KEY to .env to enable AI-assisted explanations.",
    };
  }

  try {
    if (openAiKey) {
      const res = await fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${openAiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: process.env.OPENAI_MODEL ?? "gpt-4o-mini",
          temperature: 0.2,
          response_format: { type: "json_object" },
          messages: [
            {
              role: "system",
              content:
                "You are a QNX SDP 8.0 C/C++ compiler diagnostics assistant. Return strict JSON with keys: summary, meaning, rootCause, troubleshootingSteps (array of strings), exampleCorrection (string or null). Never invent errors not present in the input and never claim source files were already modified.",
            },
            { role: "user", content: prompt },
          ],
        }),
        signal: AbortSignal.timeout(15_000),
      });

      if (res.ok) {
        const data = (await res.json()) as {
          choices?: { message?: { content?: string } }[];
        };
        const content = data.choices?.[0]?.message?.content;
        if (content) {
          const parsed = JSON.parse(content) as {
            summary?: string;
            meaning?: string;
            rootCause?: string;
            troubleshootingSteps?: string[];
            exampleCorrection?: string | null;
          };
          return {
            configured: true,
            provider: "openai",
            summary: parsed.summary ?? "AI diagnostic analysis generated.",
            meaning: parsed.meaning ?? null,
            rootCause: parsed.rootCause ?? null,
            troubleshootingSteps: Array.isArray(parsed.troubleshootingSteps)
              ? parsed.troubleshootingSteps
              : [],
            exampleCorrection: parsed.exampleCorrection ?? null,
            note: "AI-generated suggestion only. Review carefully before modifying your QNX source files.",
          };
        }
      }
    }

    if (geminiKey) {
      const model = process.env.GEMINI_MODEL ?? "gemini-2.0-flash";
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-goog-api-key": geminiKey,
          },
          body: JSON.stringify({
            contents: [
              {
                parts: [
                  {
                    text: `${prompt}\n\nRespond as JSON with keys: summary, meaning, rootCause, troubleshootingSteps (array of strings), exampleCorrection (string or null).`,
                  },
                ],
              },
            ],
            generationConfig: {
              temperature: 0.2,
              responseMimeType: "application/json",
            },
          }),
          signal: AbortSignal.timeout(15_000),
        }
      );

      if (res.ok) {
        const data = (await res.json()) as {
          candidates?: { content?: { parts?: { text?: string }[] } }[];
        };
        const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
        if (text) {
          const parsed = JSON.parse(text) as {
            summary?: string;
            meaning?: string;
            rootCause?: string;
            troubleshootingSteps?: string[];
            exampleCorrection?: string | null;
          };
          return {
            configured: true,
            provider: "gemini",
            summary: parsed.summary ?? "AI diagnostic analysis generated.",
            meaning: parsed.meaning ?? null,
            rootCause: parsed.rootCause ?? null,
            troubleshootingSteps: Array.isArray(parsed.troubleshootingSteps)
              ? parsed.troubleshootingSteps
              : [],
            exampleCorrection: parsed.exampleCorrection ?? null,
            note: "AI-generated suggestion only. Review carefully before modifying your QNX source files.",
          };
        }
      }
    }
  } catch {
    // Fall back cleanly on provider network/parse errors
  }

  return {
    configured: true,
    provider: openAiKey ? "openai" : "gemini",
    summary: "Configured AI provider did not return a valid response.",
    meaning: null,
    rootCause: null,
    troubleshootingSteps: [],
    exampleCorrection: null,
    note: "Rely on the confirmed compiler finding and rule-based QNX analysis above.",
  };
}

export async function explainDiagnosticById(
  diagnosticId: string
): Promise<DiagnosticExplanationResult | null> {
  const diagnostic = await prisma.diagnostic.findUnique({
    where: { id: diagnosticId },
    include: {
      build: {
        select: {
          id: true,
          exitCode: true,
          targetVariant: true,
          commandSummary: true,
        },
      },
    },
  });

  if (!diagnostic) {
    return null;
  }

  let sourceExcerpt = "";
  if (diagnostic.filePath) {
    const src = await readDiagnosticSourceFile(
      diagnostic.buildId,
      diagnostic.filePath
    );
    if (src) {
      const lines = src.content.split(/\r?\n/);
      const targetLine = diagnostic.line ?? 1;
      const start = Math.max(0, targetLine - 10);
      const end = Math.min(lines.length, targetLine + 10);
      sourceExcerpt = lines
        .slice(start, end)
        .map((l, idx) => `${start + idx + 1}: ${l}`)
        .join("\n");
    }
  }

  const ruleBasedAnalysis = buildRuleBasedAnalysis(diagnostic);
  const prompt = [
    `QNX SDP 8.0 Compiler Diagnostic`,
    `Severity: ${diagnostic.severity}`,
    `Category: ${diagnostic.category}`,
    `Message: ${diagnostic.message}`,
    `Location: ${diagnostic.filePath ?? "unknown"}:${diagnostic.line ?? "?"}:${diagnostic.column ?? "?"}`,
    `Build Target: ${diagnostic.build.targetVariant ?? "unknown"}`,
    `Exit Code: ${diagnostic.build.exitCode ?? "unknown"}`,
    sourceExcerpt ? `\nSource Context:\n${sourceExcerpt}` : "",
  ].join("\n");

  const aiSuggestion = await queryOptionalAiProvider(prompt);

  return {
    confirmedFindings: {
      severity: diagnostic.severity,
      category: diagnostic.category,
      message: diagnostic.message,
      filePath: diagnostic.filePath,
      line: diagnostic.line,
      column: diagnostic.column,
      exitCode: diagnostic.build.exitCode,
    },
    ruleBasedAnalysis,
    aiSuggestion,
  };
}
