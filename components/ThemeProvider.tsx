"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useSyncExternalStore,
} from "react";

export type Theme = "light" | "dark";

type ThemeContextValue = {
  theme: Theme;
  toggle: () => void;
  setTheme: (t: Theme) => void;
};

const ThemeContext = createContext<ThemeContextValue | null>(null);

const STORAGE_KEY = "ggv:theme";

function readInitial(): Theme {
  if (typeof window === "undefined") return "light";
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    if (stored === "dark" || stored === "light") return stored;
  } catch {
    // ignore
  }
  if (typeof matchMedia !== "undefined") {
    return matchMedia("(prefers-color-scheme: dark)").matches
      ? "dark"
      : "light";
  }
  return "light";
}

// Theme as an external store (localStorage + system preference). The server
// renders "light"; reading the real value through useSyncExternalStore lets
// React switch after hydration instead of failing it - reading localStorage
// in a useState initializer made dark-mode users hit hydration errors.
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((l) => l());
function subscribe(l: () => void) {
  listeners.add(l);
  const mq = typeof matchMedia !== "undefined" ? matchMedia("(prefers-color-scheme: dark)") : null;
  mq?.addEventListener?.("change", l);
  window.addEventListener("storage", l);
  return () => {
    listeners.delete(l);
    mq?.removeEventListener?.("change", l);
    window.removeEventListener("storage", l);
  };
}

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const theme = useSyncExternalStore<Theme>(subscribe, readInitial, () => "light");

  // Apply theme to <html> (the inline script in <head> already did it before
  // first paint; this keeps it in sync after changes).
  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle("dark", theme === "dark");
    // A faixa da hora no iPhone segue o theme-color: igual ao fundo da app.
    document
      .querySelector('meta[name="theme-color"]')
      ?.setAttribute("content", theme === "dark" ? "#0e0e10" : "#ffffff");
  }, [theme]);

  // Picking a theme stores it; without a stored choice the system decides.
  const setTheme = useCallback((t: Theme) => {
    try {
      window.localStorage.setItem(STORAGE_KEY, t);
    } catch {
      // ignore
    }
    notify();
  }, []);
  const toggle = useCallback(() => setTheme(readInitial() === "dark" ? "light" : "dark"), [setTheme]);

  return (
    <ThemeContext.Provider value={{ theme, toggle, setTheme }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    throw new Error("useTheme must be used inside ThemeProvider");
  }
  return ctx;
}
