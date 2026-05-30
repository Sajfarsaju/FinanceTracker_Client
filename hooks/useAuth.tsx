"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import { useRouter } from "next/navigation";
import { toast } from "react-toastify";
import type { AppUser } from "@/lib/types";
import {
  ApiError,
  clearStoredToken,
  fetchMe,
  loginRequest,
  registerRequest,
  setStoredToken,
  getStoredToken,
  notifyAuthExpired,
  onAuthExpired,
  verifySignupRequest,
  resendSignupOtpRequest,
  forgotPasswordRequest,
  resendPasswordResetOtpRequest,
  verifyPasswordResetOtpRequest,
  completePasswordResetRequest,
} from "@/lib/api";
import { decodeJwtExpMs } from "@/lib/jwt-expiry";

interface AuthContextType {
  user: AppUser | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (email: string, password: string, fullName?: string) => Promise<void>;
  verifySignup: (email: string, otp: string) => Promise<void>;
  resendSignupOtp: (email: string) => Promise<void>;
  forgotPassword: (email: string) => Promise<{ message?: string }>;
  resendPasswordResetOtp: (email: string) => Promise<void>;
  verifyPasswordResetOtp: (
    email: string,
    otp: string
  ) => Promise<{ resetToken: string }>;
  completePasswordReset: (
    resetToken: string,
    newPassword: string
  ) => Promise<{ message?: string }>;
  signOut: () => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [user, setUser] = useState<AppUser | null>(null);
  const [loading, setLoading] = useState(true);
  const sessionTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearSessionTimer = useCallback(() => {
    if (sessionTimerRef.current != null) {
      clearTimeout(sessionTimerRef.current);
      sessionTimerRef.current = null;
    }
  }, []);

  const scheduleSessionExpiry = useCallback(() => {
    clearSessionTimer();
    const token = getStoredToken();
    if (!token) return;
    const expMs = decodeJwtExpMs(token);
    if (expMs === null) return;
    const skewMs = 3000;
    const ms = Math.max(0, expMs - Date.now() - skewMs);
    if (ms <= 0) {
      clearStoredToken();
      notifyAuthExpired();
      return;
    }
    sessionTimerRef.current = setTimeout(() => {
      sessionTimerRef.current = null;
      clearStoredToken();
      notifyAuthExpired();
    }, ms);
  }, [clearSessionTimer]);

  const hydrate = useCallback(async () => {
    const token = getStoredToken();
    if (!token) {
      clearSessionTimer();
      setUser(null);
      setLoading(false);
      return;
    }
    try {
      const { user: u } = await fetchMe();
      setUser(u);
    } catch {
      clearStoredToken();
      clearSessionTimer();
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, [clearSessionTimer]);

  useEffect(() => {
    hydrate();
  }, [hydrate]);

  useEffect(() => {
    return onAuthExpired(() => {
      clearSessionTimer();
      setUser(null);
      toast.info("Session ended (1 hour). Please sign in again.");
      router.replace("/auth");
    });
  }, [router, clearSessionTimer]);

  useEffect(() => {
    if (!user) {
      clearSessionTimer();
      return;
    }
    scheduleSessionExpiry();
    return () => clearSessionTimer();
  }, [user?.id, user, clearSessionTimer, scheduleSessionExpiry]);

  const login = useCallback(async (email: string, password: string) => {
    const { user: u, token } = await loginRequest(email, password);
    setStoredToken(token);
    setUser(u);
  }, []);

  const register = useCallback(
    async (email: string, password: string, fullName?: string) => {
      await registerRequest(email, password, fullName);
    },
    []
  );

  const verifySignup = useCallback(async (email: string, otp: string) => {
    const { user: u, token } = await verifySignupRequest(email, otp);
    setStoredToken(token);
    setUser(u);
  }, []);

  const resendSignupOtp = useCallback(async (email: string) => {
    await resendSignupOtpRequest(email);
  }, []);

  const forgotPassword = useCallback(async (email: string) => {
    return forgotPasswordRequest(email);
  }, []);

  const resendPasswordResetOtp = useCallback(async (email: string) => {
    await resendPasswordResetOtpRequest(email);
  }, []);

  const verifyPasswordResetOtp = useCallback(
    async (email: string, otp: string) => {
      const res = await verifyPasswordResetOtpRequest(email, otp);
      const t = typeof res.resetToken === "string" ? res.resetToken : "";
      if (!t.trim())
        throw new ApiError(502, "Missing reset confirmation from server.");
      return { resetToken: t };
    },
    []
  );

  const completePasswordReset = useCallback(
    async (resetToken: string, newPassword: string) => {
      return completePasswordResetRequest(resetToken, newPassword);
    },
    []
  );

  const signOut = useCallback(() => {
    clearSessionTimer();
    clearStoredToken();
    setUser(null);
    toast.info("Signed out");
  }, [clearSessionTimer]);

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        login,
        register,
        verifySignup,
        resendSignupOtp,
        forgotPassword,
        resendPasswordResetOtp,
        verifyPasswordResetOtp,
        completePasswordReset,
        signOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
