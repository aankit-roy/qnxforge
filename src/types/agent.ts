export type AgentConnectionState =
  | "connected_qnx"
  | "agent_no_toolchain"
  | "disconnected"
  | "demo";

export interface DetectedQnxInstallation {
  path: string;
  hasEnvScript: boolean;
  hasQcc: boolean;
  hasMake: boolean;
  targetArchitectures: string[];
}

export interface EnvironmentDiagnosticCheck {
  id: string;
  label: string;
  status: "pass" | "warn" | "fail";
  detail: string;
}

export interface QccTargetInfo {
  name: string;
  isDefault: boolean;
}

export interface AgentStatusSnapshot {
  state: AgentConnectionState;
  agentOnline: boolean;
  agentUrl: string;
  hasServerToken: boolean;
  sdpVersion: string | null;
  qnxBasePath: string | null;
  qccAvailable: boolean;
  qccVersion: string | null;
  qccPath: string | null;
  qppPath: string | null;
  makePath: string | null;
  makeVersion: string | null;
  qnxHost: string | null;
  qnxTarget: string | null;
  environmentConfigured: boolean;
  availableTargets: QccTargetInfo[];
  targetArchitectures: string[];
  detectedInstallations: DetectedQnxInstallation[];
  checks: EnvironmentDiagnosticCheck[];
  lastConnectedAt: string | null;
  verifiedAt: string | null;
  errorMessage: string | null;
}

export const INITIAL_AGENT_STATUS: AgentStatusSnapshot = {
  state: "disconnected",
  agentOnline: false,
  agentUrl: "http://127.0.0.1:4780",
  hasServerToken: false,
  sdpVersion: null,
  qnxBasePath: null,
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
  lastConnectedAt: null,
  verifiedAt: null,
  errorMessage: null,
};
