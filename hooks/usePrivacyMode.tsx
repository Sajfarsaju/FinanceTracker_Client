"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";

const STORAGE_KEY = "financeflow_privacy_mode";

export type PrivacyModeContextValue = {
  privacyMode: boolean;
  setPrivacyMode: (next: boolean) => void;
  togglePrivacyMode: () => void;
};

const PrivacyModeContext = createContext<PrivacyModeContextValue | undefined>(
  undefined,
);

export function PrivacyModeProvider({ children }: { children: React.ReactNode }) {
  const [privacyMode, setPrivacyModeState] = useState(false);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    try {
      const v = localStorage.getItem(STORAGE_KEY);
      setPrivacyModeState(v === "1" || v === "true");
    } catch {
      /* ignore */
    }
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem(STORAGE_KEY, privacyMode ? "1" : "0");
    } catch {
      /* ignore quota / private mode */
    }
  }, [privacyMode, hydrated]);

  useEffect(() => {
    function onStorage(e: StorageEvent) {
      if (e.key !== STORAGE_KEY || e.newValue === null) return;
      setPrivacyModeState(e.newValue === "1" || e.newValue === "true");
    }
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  const setPrivacyMode = useCallback((next: boolean) => {
    setPrivacyModeState(next);
  }, []);

  const togglePrivacyMode = useCallback(() => {
    setPrivacyModeState((prev) => !prev);
  }, []);

  const value = useMemo(
    () => ({ privacyMode, setPrivacyMode, togglePrivacyMode }),
    [privacyMode, setPrivacyMode, togglePrivacyMode],
  );

  return (
    <PrivacyModeContext.Provider value={value}>
      {children}
    </PrivacyModeContext.Provider>
  );
}

export function usePrivacyMode(): PrivacyModeContextValue {
  const ctx = useContext(PrivacyModeContext);
  if (!ctx) {
    throw new Error("usePrivacyMode must be used within PrivacyModeProvider");
  }
  return ctx;
}
