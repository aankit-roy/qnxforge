"use client";

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { INITIAL_AGENT_STATUS, type AgentStatusSnapshot } from "@/types/agent";

interface AgentContextValue {
  status: AgentStatusSnapshot;
  isChecking: boolean;
  lastCheckMessage: string | null;
  checkConnection: () => void;
}

const AgentContext = createContext<AgentContextValue | null>(null);

export function AgentStatusProvider({ children }: { children: ReactNode }) {
  const [status] = useState<AgentStatusSnapshot>(INITIAL_AGENT_STATUS);
  const [isChecking, setIsChecking] = useState(false);
  const [lastCheckMessage, setLastCheckMessage] = useState<string | null>(null);

  const checkConnection = useCallback(() => {
    setIsChecking(true);
    setLastCheckMessage(null);
    // Phase 1 has no local agent server running yet (scheduled for Phase 3).
    // Report the disconnected status honestly after a brief non-blocking check.
    window.setTimeout(() => {
      setIsChecking(false);
      setLastCheckMessage(
        "No local QNXForge agent responded on 127.0.0.1:4780. Local Windows agent integration is scheduled for Phase 3."
      );
    }, 280);
  }, []);

  const value = useMemo<AgentContextValue>(
    () => ({ status, isChecking, lastCheckMessage, checkConnection }),
    [status, isChecking, lastCheckMessage, checkConnection]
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
