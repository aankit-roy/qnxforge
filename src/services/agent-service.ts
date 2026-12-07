import { prisma } from "@/lib/database/prisma";
import type {
  AgentStatusSnapshot,
  DetectedQnxInstallation,
  EnvironmentDiagnosticCheck,
  QccTargetInfo,
} from "@/types/agent";

interface RawAgentEnvironmentResponse {
  agentOnline: boolean;
  toolchainAvailable: boolean;
  environmentConfigured: boolean;
  sdpVersion: string | null;
  qnxBasePath: string | null;
  qnxHost: string | null;
  qnxTarget: string | null;
  qccPath: string | null;
  qppPath: string | null;
  makePath: string | null;
  qccVersion: string | null;
  makeVersion: string | null;
  availableTargets: QccTargetInfo[];
  targetArchitectures: string[];
  detectedInstallations: DetectedQnxInstallation[];
  checks: EnvironmentDiagnosticCheck[];
  verifiedAt: string;
}

const DEFAULT_AGENT_URL = "http://127.0.0.1:4780";

async function getOrCreateAgentRecord() {
  const existing = await prisma.agentConnection.findFirst({
    orderBy: { updatedAt: "desc" },
  });
  if (existing) {
    return existing;
  }
  return prisma.agentConnection.create({
    data: {
      agentUrl: process.env.QNX_AGENT_URL ?? DEFAULT_AGENT_URL,
      status: "disconnected",
      qnxBasePath: "C:\\QNX\\qnx800_2",
    },
  });
}

function getServerAgentToken(): string {
  return process.env.QNX_AGENT_TOKEN ?? "";
}

export async function probeAndPersistAgentStatus(options?: {
  agentUrl?: string;
  qnxBasePath?: string;
}): Promise<AgentStatusSnapshot> {
  const record = await getOrCreateAgentRecord();
  const targetUrl = (
    options?.agentUrl ??
    process.env.QNX_AGENT_URL ??
    record.agentUrl ??
    DEFAULT_AGENT_URL
  ).replace(/\/+$/, "");

  const requestedBase =
    options?.qnxBasePath ?? record.qnxBasePath ?? undefined;
  const token = getServerAgentToken();
  const hasServerToken = token.length >= 16;

  if (!hasServerToken) {
    await prisma.agentConnection.update({
      where: { id: record.id },
      data: {
        agentUrl: targetUrl,
        status: "disconnected",
        ...(requestedBase ? { qnxBasePath: requestedBase } : {}),
      },
    });
    return {
      state: "disconnected",
      agentOnline: false,
      agentUrl: targetUrl,
      hasServerToken: false,
      sdpVersion: null,
      qnxBasePath: requestedBase ?? null,
      qccAvailable: false,
      qccVersion: null,
      qccPath: null,
      qppPath: null,
      makePath: null,
      makeVersion: null,
      qnxHost: null,
      qnxTarget: null,
      environmentConfigured: false,
      availableTargets: [],
      targetArchitectures: [],
      detectedInstallations: [],
      checks: [],
      lastConnectedAt: record.lastConnectedAt
        ? record.lastConnectedAt.toISOString()
        : null,
      verifiedAt: null,
      errorMessage:
        "QNX_AGENT_TOKEN is missing in .env. Restart Next.js after configuring QNX_AGENT_TOKEN.",
    };
  }

  try {
    const endpoint = requestedBase
      ? `${targetUrl}/environment/verify`
      : `${targetUrl}/environment`;

    const response = await fetch(endpoint, {
      method: requestedBase ? "POST" : "GET",
      headers: {
        Authorization: `Bearer ${token}`,
        ...(requestedBase ? { "Content-Type": "application/json" } : {}),
      },
      body: requestedBase
        ? JSON.stringify({ qnxBasePath: requestedBase })
        : undefined,
      cache: "no-store",
      signal: AbortSignal.timeout(8000),
    });

    if (response.status === 401) {
      await prisma.agentConnection.update({
        where: { id: record.id },
        data: { agentUrl: targetUrl, status: "disconnected" },
      });
      return {
        state: "disconnected",
        agentOnline: true,
        agentUrl: targetUrl,
        hasServerToken,
        sdpVersion: null,
        qnxBasePath: requestedBase ?? null,
        qccAvailable: false,
        qccVersion: null,
        qccPath: null,
        qppPath: null,
        makePath: null,
        makeVersion: null,
        qnxHost: null,
        qnxTarget: null,
        environmentConfigured: false,
        availableTargets: [],
        targetArchitectures: [],
        detectedInstallations: [],
        checks: [],
        lastConnectedAt: record.lastConnectedAt
          ? record.lastConnectedAt.toISOString()
          : null,
        verifiedAt: null,
        errorMessage:
          "Local agent rejected authentication (401). Ensure QNX_AGENT_TOKEN in .env matches agent/.env.",
      };
    }

    if (!response.ok) {
      const errData = (await response.json().catch(() => ({}))) as {
        error?: string;
      };
      return {
        state: "agent_no_toolchain",
        agentOnline: true,
        agentUrl: targetUrl,
        hasServerToken,
        sdpVersion: null,
        qnxBasePath: requestedBase ?? null,
        qccAvailable: false,
        qccVersion: null,
        qccPath: null,
        qppPath: null,
        makePath: null,
        makeVersion: null,
        qnxHost: null,
        qnxTarget: null,
        environmentConfigured: false,
        availableTargets: [],
        targetArchitectures: [],
        detectedInstallations: [],
        checks: [],
        lastConnectedAt: record.lastConnectedAt
          ? record.lastConnectedAt.toISOString()
          : null,
        verifiedAt: null,
        errorMessage:
          errData.error ?? `Agent returned HTTP ${response.status}.`,
      };
    }

    const report = (await response.json()) as RawAgentEnvironmentResponse;
    const isFullConnected =
      report.toolchainAvailable && report.environmentConfigured;
    const state = isFullConnected ? "connected_qnx" : "agent_no_toolchain";
    const now = new Date();

    const updated = await prisma.agentConnection.update({
      where: { id: record.id },
      data: {
        agentUrl: targetUrl,
        status: state,
        qnxBasePath: report.qnxBasePath ?? requestedBase ?? null,
        toolchainVersion: report.qccVersion ?? report.sdpVersion ?? null,
        lastConnectedAt: now,
      },
    });

    return {
      state,
      agentOnline: true,
      agentUrl: targetUrl,
      hasServerToken,
      sdpVersion: report.sdpVersion,
      qnxBasePath: report.qnxBasePath,
      qccAvailable: report.toolchainAvailable,
      qccVersion: report.qccVersion,
      qccPath: report.qccPath,
      qppPath: report.qppPath,
      makePath: report.makePath,
      makeVersion: report.makeVersion,
      qnxHost: report.qnxHost,
      qnxTarget: report.qnxTarget,
      environmentConfigured: report.environmentConfigured,
      availableTargets: report.availableTargets,
      targetArchitectures: report.targetArchitectures,
      detectedInstallations: report.detectedInstallations,
      checks: report.checks,
      lastConnectedAt: updated.lastConnectedAt
        ? updated.lastConnectedAt.toISOString()
        : now.toISOString(),
      verifiedAt: report.verifiedAt,
      errorMessage: isFullConnected
        ? null
        : "Local agent is running, but QNX SDP 8.0 / qcc could not be verified at the selected path.",
    };
  } catch (err) {
    await prisma.agentConnection.update({
      where: { id: record.id },
      data: {
        agentUrl: targetUrl,
        status: "disconnected",
        ...(requestedBase ? { qnxBasePath: requestedBase } : {}),
      },
    });

    const reason =
      err instanceof Error && err.name === "TimeoutError"
        ? `Timed out connecting to local agent at ${targetUrl}.`
        : `Local QNX agent is not running at ${targetUrl}. Start it with "npm run agent:dev".`;

    return {
      state: "disconnected",
      agentOnline: false,
      agentUrl: targetUrl,
      hasServerToken,
      sdpVersion: null,
      qnxBasePath: requestedBase ?? record.qnxBasePath ?? null,
      qccAvailable: false,
      qccVersion: null,
      qccPath: null,
      qppPath: null,
      makePath: null,
      makeVersion: null,
      qnxHost: null,
      qnxTarget: null,
      environmentConfigured: false,
      availableTargets: [],
      targetArchitectures: [],
      detectedInstallations: [],
      checks: [],
      lastConnectedAt: record.lastConnectedAt
        ? record.lastConnectedAt.toISOString()
        : null,
      verifiedAt: null,
      errorMessage: reason,
    };
  }
}

export async function detectQnxInstallationsFromAgent(): Promise<{
  detectedInstallations: DetectedQnxInstallation[];
  detectedAt: string;
}> {
  const record = await getOrCreateAgentRecord();
  const targetUrl = (
    process.env.QNX_AGENT_URL ??
    record.agentUrl ??
    DEFAULT_AGENT_URL
  ).replace(/\/+$/, "");
  const token = getServerAgentToken();

  const res = await fetch(`${targetUrl}/environment/detect`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: "{}",
    cache: "no-store",
    signal: AbortSignal.timeout(8000),
  });

  if (!res.ok) {
    const err = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(
      err.error ?? `Agent detect failed with HTTP ${res.status}.`
    );
  }

  return res.json();
}
