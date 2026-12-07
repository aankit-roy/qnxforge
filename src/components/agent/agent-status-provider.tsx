"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { INITIAL_AGENT_STATUS, type AgentStatusSnapshot } from "@/types/agent";

interface AgentContextValue {
  status: AgentStatusSnapshot;
  isChecking: boolean;
  lastCheckMessage: string | null;
  checkConnection: () => Promise<void>;
  connectAgent: (options?: {
    agentUrl?: string;
    qnxBasePath?: string;
  }) => Promise<AgentStatusSnapshot | null>;
  detectInstallations: () => Promise<AgentStatusSnapshot | null>;
  verifyEnvironment: (qnxBasePath?: string) => Promise<AgentStatusSnapshot | null>;
}

const AgentContext = createContext<AgentContextValue | null>(null);

export function AgentStatusProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<AgentStatusSnapshot>(INITIAL_AGENT_STATUS);
  const [isChecking, setIsChecking] = useState(false);
  const [lastCheckMessage, setLastCheckMessage] = useState<string | null>(null);

  // Initial non-blocking status fetch on mount
  useEffect(() => {
    let active = true;
    fetch("/api/agent/status", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: AgentStatusSnapshot | null) => {
        if (active && data) {
          setStatus(data);
        }
      })
      .catch(() => {
        // Keep initial disconnected snapshot if web server check fails
      });
    return () => {
      active = false;
    };
  }, []);

  const checkConnection = useCallback(async () => {
    setIsChecking(true);
    setLastCheckMessage(null);
    try {
      const res = await fetch("/api/agent/status", { cache: "no-store" });
      const data: AgentStatusSnapshot = await res.json();
      setStatus(data);
      setLastCheckMessage(
        data.errorMessage ??
          (data.state === "connected_qnx"
            ? `Verified ${data.sdpVersion} at ${data.qnxBasePath}`
            : null)
      );
    } catch {
      setLastCheckMessage("Failed to reach QNXForge backend /api/agent/status.");
    } finally {
      setIsChecking(false);
    }
  }, []);

  const connectAgent = useCallback(
    async (options?: { agentUrl?: string; qnxBasePath?: string }) => {
      setIsChecking(true);
      setLastCheckMessage(null);
      try {
        const res = await fetch("/api/agent/connect", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(options ?? {}),
        });
        const data = await res.json();
        if (!res.ok) {
          setLastCheckMessage(data.error ?? "Failed to connect to local agent.");
          return null;
        }
        setStatus(data);
        setLastCheckMessage(
          data.errorMessage ??
            (data.state === "connected_qnx"
              ? `Connected to ${data.sdpVersion} (${data.qnxBasePath})`
              : null)
        );
        return data as AgentStatusSnapshot;
      } catch {
        setLastCheckMessage("Network error while connecting to local agent.");
        return null;
      } finally {
        setIsChecking(false);
      }
    },
    []
  );

  const detectInstallations = useCallback(async () => {
    setIsChecking(true);
    setLastCheckMessage(null);
    try {
      const res = await fetch("/api/environment", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "detect" }),
      });
      const data = await res.json();
      if (!res.ok) {
        setLastCheckMessage(
          data.error ?? "Failed to detect QNX installations."
        );
        return null;
      }
      setStatus(data);
      setLastCheckMessage(
        `Detected ${data.detectedInstallations?.length ?? 0} QNX SDP installation(s).`
      );
      return data as AgentStatusSnapshot;
    } catch {
      setLastCheckMessage("Unable to reach /api/environment.");
      return null;
    } finally {
      setIsChecking(false);
    }
  }, []);

  const verifyEnvironment = useCallback(async (qnxBasePath?: string) => {
    setIsChecking(true);
    setLastCheckMessage(null);
    try {
      const res = await fetch("/api/environment", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "verify", qnxBasePath }),
      });
      const data = await res.json();
      if (!res.ok) {
        setLastCheckMessage(data.error ?? "Environment verification failed.");
        return null;
      }
      setStatus(data);
      setLastCheckMessage(
        data.errorMessage ??
          `Environment verified at ${data.qnxBasePath} (${data.availableTargets?.length ?? 0} qcc targets).`
      );
      return data as AgentStatusSnapshot;
    } catch {
      setLastCheckMessage("Unable to reach /api/environment.");
      return null;
    } finally {
      setIsChecking(false);
    }
  }, []);

  const value = useMemo<AgentContextValue>(
    () => ({
      status,
      isChecking,
      lastCheckMessage,
      checkConnection,
      connectAgent,
      detectInstallations,
      verifyEnvironment,
    }),
    [
      status,
      isChecking,
      lastCheckMessage,
      checkConnection,
      connectAgent,
      detectInstallations,
      verifyEnvironment,
    ]
  );

  return (
    <AgentContext.Provider value={value}>{children}</AgentContext.Provider>
  );
}

export function useAgentStatus() {
  const ctx = useContext(AgentContext);
  if (!ctx) {
    throw new Error("useAgentStatus must be used inside AgentStatusProvider");
  }
  return ctx;
}
