"use client";

import {
  createContext,
  startTransition,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

export type ThemePreference = "dark" | "light" | "system";
export type ResolvedTheme = "dark" | "light";

export const THEME_STORAGE_KEY = "qnxforge-theme";

interface ThemeContextValue {
  preference: ThemePreference;
  resolvedTheme: ResolvedTheme;
  setTheme: (next: ThemePreference) => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

function resolveSystemTheme(): ResolvedTheme {
  if (typeof window === "undefined") {
    return "dark";
  }
  return window.matchMedia("(prefers-color-scheme: dark)").matches
    ? "dark"
    : "light";
}

function readStoredPreference(): ThemePreference {
  if (typeof window === "undefined") {
    return "dark";
  }
  try {
    const raw = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (raw === "dark" || raw === "light" || raw === "system") {
      return raw;
    }
  } catch {
    // Ignore storage access restrictions
  }
  return "dark";
}

function applyThemeAttribute(resolved: ResolvedTheme) {
  if (typeof document === "undefined") {
    return;
  }
  document.documentElement.setAttribute("data-theme", resolved);
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [preference, setPreference] = useState<ThemePreference>("dark");
  const [systemTheme, setSystemTheme] = useState<ResolvedTheme>("dark");

  const resolvedTheme: ResolvedTheme =
    preference === "system" ? systemTheme : preference;

  // Hydrate stored theme and system color-scheme after mount without hydration mismatch
  useEffect(() => {
    const stored = readStoredPreference();
    const sys = resolveSystemTheme();
    startTransition(() => {
      setPreference(stored);
      setSystemTheme(sys);
    });
  }, []);

  // Re-apply data-theme synchronously before paint (also guards React Strict Mode dev remounts)
  useLayoutEffect(() => {
    const effective =
      preference === "system" ? resolveSystemTheme() : preference;
    applyThemeAttribute(effective);
  }, [preference, systemTheme]);

  // Listen for OS theme changes when preference is "system"
  useEffect(() => {
    if (typeof window === "undefined") {
      return;
    }
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const handleChange = (event: MediaQueryListEvent) => {
      const next: ResolvedTheme = event.matches ? "dark" : "light";
      startTransition(() => {
        setSystemTheme(next);
      });
      if (readStoredPreference() === "system") {
        applyThemeAttribute(next);
      }
    };
    media.addEventListener("change", handleChange);
    return () => media.removeEventListener("change", handleChange);
  }, []);

  const setTheme = useCallback((next: ThemePreference) => {
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, next);
    } catch {
      // Ignore storage access restrictions
    }
    const effective = next === "system" ? resolveSystemTheme() : next;
    applyThemeAttribute(effective);
    setPreference(next);
    if (next === "system") {
      setSystemTheme(effective);
    }
  }, []);

  const value = useMemo<ThemeContextValue>(
    () => ({ preference, resolvedTheme, setTheme }),
    [preference, resolvedTheme, setTheme]
  );

  return (
    <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
  );
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    throw new Error("useTheme must be used inside ThemeProvider");
  }
  return ctx;
}
