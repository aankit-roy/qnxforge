import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

export interface AgentConfig {
  host: string;
  port: number;
  token: string;
  defaultQnxBase: string;
}

function parseDotEnvFile(filePath: string): Record<string, string> {
  const result: Record<string, string> = {};
  if (!fs.existsSync(filePath)) {
    return result;
  }
  const content = fs.readFileSync(filePath, "utf-8");
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) {
      continue;
    }
    const eqIndex = line.indexOf("=");
    if (eqIndex <= 0) {
      continue;
    }
    const key = line.slice(0, eqIndex).trim();
    let value = line.slice(eqIndex + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    result[key] = value;
  }
  return result;
}

export function loadAgentConfig(): AgentConfig {
  const currentDir = path.dirname(fileURLToPath(import.meta.url));
  const agentRoot = path.resolve(currentDir, "..");
  const dotEnv = parseDotEnvFile(path.join(agentRoot, ".env"));

  const host = process.env.QNX_AGENT_HOST ?? dotEnv.QNX_AGENT_HOST ?? "127.0.0.1";
  const rawPort = process.env.QNX_AGENT_PORT ?? dotEnv.QNX_AGENT_PORT ?? "4780";
  const parsedPort = Number.parseInt(rawPort, 10);
  const port =
    Number.isFinite(parsedPort) && parsedPort > 0 && parsedPort <= 65535
      ? parsedPort
      : 4780;

  const token = process.env.QNX_AGENT_TOKEN ?? dotEnv.QNX_AGENT_TOKEN ?? "";
  const defaultQnxBase =
    process.env.QNX_DEFAULT_BASE ??
    dotEnv.QNX_DEFAULT_BASE ??
    "C:\\QNX\\qnx800_2";

  return {
    host,
    port,
    token,
    defaultQnxBase,
  };
}
