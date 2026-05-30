import type {
  AppUser,
  CustomCategoryDef,
  Expense,
  ExpenseTxnType,
  Income,
} from "@/lib/types";

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
    public code?: string
  ) {
    super(message);
    this.name = "ApiError";
  }
}

/**
 * JWT in localStorage: simple for SPA + personal use; scripts on the origin can read it (XSS risk).
 * For multi-user production hardening prefer httpOnly + Secure cookies and CSRF strategy instead.
 */
export const AUTH_TOKEN_KEY = "financeflow_token";

const AUTH_EXPIRED_EVENT = "financeflow-auth-expired";

export function notifyAuthExpired() {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent(AUTH_EXPIRED_EVENT));
  }
}

export function onAuthExpired(callback: () => void) {
  if (typeof window === "undefined") return () => {};
  window.addEventListener(AUTH_EXPIRED_EVENT, callback);
  return () => window.removeEventListener(AUTH_EXPIRED_EVENT, callback);
}

function normalizeConfiguredApiBase(raw: string): string {
  const normalized = raw.replace(/\/$/, "");
  try {
    const withProto = /:\/\//.test(normalized)
      ? normalized
      : `http://${normalized}`;
    const u = new URL(withProto);
    const pathOnly = u.pathname.replace(/\/$/, "");
    if (pathOnly === "" || pathOnly === "/") return `${u.origin}/api`;
    return `${u.origin}${u.pathname.replace(/\/$/, "")}`;
  } catch {
    return "http://127.0.0.1:5000/api";
  }
}

/**
 * Build base used with paths like `/auth/login` → final URL `{base}/auth/login` (= …/api/auth/login).
 *
 * **Browser**: if `NEXT_PUBLIC_API_URL` is unset, use **`""`** so fetch goes to same-origin **`/api/...`**
 * (proxied via `next.config.ts` → Express — avoids wrong host + fixes `localhost:3000/api` pitfalls).
 *
 * **Server**: direct `INTERNAL_API_URL` or `127.0.0.1:5000/api` (rewrites apply to inbound browser requests only).
 *
 * **Same-origin override**: env points at this Next URL (common mistake) → use proxy (`""`).
 */
export function getApiBaseUrl(): string {
  const raw = process.env.NEXT_PUBLIC_API_URL?.trim();
  const serverDirect = process.env.INTERNAL_API_URL?.trim() ?? "";

  const internal = serverDirect.length
    ? normalizeConfiguredApiBase(serverDirect)
    : "http://127.0.0.1:5000/api";

  if (!raw) {
    return typeof window !== "undefined" ? "" : internal;
  }

  const base = normalizeConfiguredApiBase(raw);

  if (typeof window !== "undefined") {
    try {
      const resolved = base.startsWith("/")
        ? `${window.location.origin}${base}`
        : base;
      const u = new URL(resolved);
      if (u.origin === window.location.origin) return "";
    } catch {
      /* keep base */
    }
  }

  return base;
}

function resolveApiRequestUrl(path: string): string {
  const segment = path.startsWith("/") ? path : `/${path}`;
  const base = getApiBaseUrl();

  /** Same-origin proxy: prepend /api once (Express mounts at /api). */
  if (base === "") {
    const noDup = segment.startsWith("/api/") ? segment : `/api${segment}`;
    return noDup.replace(/\/+/g, "/");
  }

  const cleanBase = base.replace(/\/$/, "");
  return `${cleanBase}${segment}`;
}

export function clearStoredToken() {
  if (typeof window !== "undefined") localStorage.removeItem(AUTH_TOKEN_KEY);
}

export function setStoredToken(token: string) {
  if (typeof window !== "undefined") localStorage.setItem(AUTH_TOKEN_KEY, token);
}

export function getStoredToken(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem(AUTH_TOKEN_KEY);
}

async function request<T>(
  path: string,
  init: RequestInit & { skipAuth?: boolean } = {}
): Promise<T> {
  const url = resolveApiRequestUrl(path);
  const headers = new Headers(init.headers);
  const hasBody =
    init.body !== undefined &&
    init.body !== null &&
    !(typeof init.body === "string" && init.body === "");
  if (
    hasBody &&
    !(init.body instanceof FormData) &&
    !headers.has("Content-Type")
  ) {
    headers.set("Content-Type", "application/json");
  }
  const skipAuth = init.skipAuth === true;
  if (!skipAuth && typeof window !== "undefined") {
    const token = localStorage.getItem(AUTH_TOKEN_KEY);
    if (token) headers.set("Authorization", `Bearer ${token}`);
  }

  let res: Response;
  try {
    res = await fetch(url, {
      ...init,
      headers,
      cache: "no-store",
    });
  } catch {
    throw new ApiError(
      0,
      "Cannot reach the API. Ensure the backend is running and NEXT_PUBLIC_API_URL matches your server (default http://localhost:5000/api)."
    );
  }

  if (res.status === 204) return undefined as T;

  let body: Record<string, unknown> = {};
  const text = await res.text();
  if (text) {
    try {
      body = JSON.parse(text) as Record<string, unknown>;
    } catch {
      body = {};
    }
  }

  if (!res.ok) {
    const code = typeof body.code === "string" ? body.code : undefined;
    const msg =
      typeof body.error === "string"
        ? body.error
        : `Request failed (${res.status})`;

    if (res.status === 401 && !skipAuth && typeof window !== "undefined") {
      clearStoredToken();
      notifyAuthExpired();
    }

    throw new ApiError(res.status, msg, code);
  }

  return body as T;
}

export async function loginRequest(
  email: string,
  password: string
): Promise<{ user: AppUser; token: string }> {
  return request("/auth/login", {
    method: "POST",
    skipAuth: true,
    body: JSON.stringify({ email, password }),
  });
}

export type RegisterInitResponse = {
  needsVerification: true;
  email: string;
  message?: string;
};

export async function registerRequest(
  email: string,
  password: string,
  fullName?: string
): Promise<RegisterInitResponse> {
  return request("/auth/register", {
    method: "POST",
    skipAuth: true,
    body: JSON.stringify({ email, password, fullName }),
  });
}

export async function verifySignupRequest(
  email: string,
  otp: string
): Promise<{ user: AppUser; token: string }> {
  return request("/auth/verify-signup", {
    method: "POST",
    skipAuth: true,
    body: JSON.stringify({ email, otp: String(otp) }),
  });
}

export async function resendSignupOtpRequest(email: string): Promise<{
  ok: boolean;
  message?: string;
}> {
  return request("/auth/resend-signup-otp", {
    method: "POST",
    skipAuth: true,
    body: JSON.stringify({ email }),
  });
}

export async function forgotPasswordRequest(email: string): Promise<{
  ok?: boolean;
  message?: string;
}> {
  return request("/auth/forgot-password", {
    method: "POST",
    skipAuth: true,
    body: JSON.stringify({ email }),
  });
}

export async function resendPasswordResetOtpRequest(email: string): Promise<{
  ok?: boolean;
  message?: string;
}> {
  return request("/auth/resend-reset-otp", {
    method: "POST",
    skipAuth: true,
    body: JSON.stringify({ email }),
  });
}

export async function verifyPasswordResetOtpRequest(
  email: string,
  otp: string
): Promise<{ ok?: boolean; resetToken?: string; message?: string }> {
  const body = JSON.stringify({
    email: String(email ?? "").trim().toLowerCase(),
    otp: String(otp ?? "").replace(/\s/g, ""),
  });
  try {
    return await request("/auth/verify-reset-otp", {
      method: "POST",
      skipAuth: true,
      body,
    });
  } catch (e) {
    if (e instanceof ApiError && e.status === 404) {
      return await request("/auth/password-reset/verify-otp", {
        method: "POST",
        skipAuth: true,
        body,
      });
    }
    throw e;
  }
}

export async function completePasswordResetRequest(
  resetToken: string,
  newPassword: string
): Promise<{ ok?: boolean; message?: string }> {
  const body = JSON.stringify({ resetToken, newPassword });
  try {
    return await request("/auth/complete-password-reset", {
      method: "POST",
      skipAuth: true,
      body,
    });
  } catch (e) {
    if (e instanceof ApiError && e.status === 404) {
      return await request("/auth/password-reset/complete", {
        method: "POST",
        skipAuth: true,
        body,
      });
    }
    throw e;
  }
}

export async function fetchMe(): Promise<{ user: AppUser }> {
  return request("/auth/me");
}

/** Confirms the signed-in user’s current password (never logged or persisted client-side). */
export async function verifyAccountPassword(password: string): Promise<{ valid: true }> {
  const body = JSON.stringify({ password });
  try {
    return await request<{ valid: true }>("/auth/verify-password", {
      method: "POST",
      body,
    });
  } catch (e) {
    if (e instanceof ApiError && e.status === 404 && e.message === "Not found") {
      return await request<{ valid: true }>("/auth/verify_password", {
        method: "POST",
        body,
      });
    }
    throw e;
  }
}

export type DashboardPayload = {
  expenses: Expense[];
  income: Income[];
  weekly_budget: number;
  profile: {
    parentGroups: string[];
    customCategories: CustomCategoryDef[];
    customSources: string[];
    cycleStartDay: number;
  };
};

export async function fetchDashboard(): Promise<DashboardPayload> {
  return request<DashboardPayload>("/transactions");
}

export async function createExpense(
  body: Omit<Expense, "id" | "user_id"> & { txnKind?: ExpenseTxnType },
) {
  return request<Expense>("/expenses", {
    method: "POST",
    body: JSON.stringify(body),
  });
}

export async function deleteExpense(id: string) {
  await request(`/expenses/${id}`, { method: "DELETE" });
}

export type ExpenseUpdateBody = Partial<
  Pick<
    Expense,
    | "amount"
    | "category"
    | "categoryGroup"
    | "description"
    | "date"
    | "type"
    | "txnKind"
    | "person"
    | "status"
  >
>;

export async function updateExpense(id: string, body: ExpenseUpdateBody) {
  return request<Expense>(`/expenses/${id}`, {
    method: "PATCH",
    body: JSON.stringify(body),
  });
}

export async function createIncome(
  body: Omit<Income, "id" | "user_id"> & { date: string }
) {
  return request<Income>("/income", {
    method: "POST",
    body: JSON.stringify(body),
  });
}

export async function deleteIncome(id: string) {
  await request(`/income/${id}`, { method: "DELETE" });
}

export async function patchBudget(weekly_budget: number) {
  return request<{ weekly_budget: number }>(`/budget`, {
    method: "PATCH",
    body: JSON.stringify({ weekly_budget }),
  });
}

export type ProfileResponse = {
  parentGroups: string[];
  customCategories: CustomCategoryDef[];
  customSources: string[];
  cycleStartDay: number;
};

export async function fetchProfile(): Promise<ProfileResponse> {
  return request("/profile");
}

export async function patchProfile(patch: {
  parentGroups?: string[];
  customCategories?: (string | CustomCategoryDef)[];
  customSources?: string[];
  cycleStartDay?: number;
}) {
  return request<ProfileResponse>(`/profile`, {
    method: "PATCH",
    body: JSON.stringify(patch),
  });
}

export async function bulkAssignExpenseGroups(
  assignments: { category: string; group: string }[],
) {
  return request<{ ok: boolean; modifiedCount: number }>(
    "/expenses/bulk-group",
    {
      method: "PATCH",
      body: JSON.stringify({ assignments }),
    },
  );
}
