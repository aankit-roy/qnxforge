export type AgentConnectionState =
  | "connected_qnx"
  | "agent_no_toolchain"
  | "disconnected"
  | "demo";

export interface AgentStatusSnapshot {
  state: AgentConnectionState;
  agentUrl: string;
  sdpVersion: string | null;
  qccAvailable: boolean;
  qccVersion: string | null;
  qnxHost: string | null;
  qnxTarget: string | null;
  environmentConfigured: boolean;
  lastConnectedAt: string | null;
}

export const INITIAL_AGENT_STATUS: AgentStatusSnapshot = {
  state: "disconnected",
  agentUrl: "http://127.0.0.1:4780",
  sdpVersion: null,
  qccAvailable: false,
  qccVersion: null,
  qnxHost: null,
  qnxTarget: null,
  environmentConfigured: false,
  lastConnectedAt: null,
};
