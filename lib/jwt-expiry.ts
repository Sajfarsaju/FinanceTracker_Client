/** Read JWT `exp` (seconds) without verifying — only for client-side session timers. */
export function decodeJwtExpMs(token: string): number | null {
  try {
    const segment = token.split(".")[1];
    if (!segment) return null;
    const base64 = segment.replace(/-/g, "+").replace(/_/g, "/");
    const pad = base64.length % 4;
    const padded =
      pad === 0 ? base64 : base64 + "=".repeat(4 - pad);
    if (typeof atob !== "function") return null;
    const payload = JSON.parse(atob(padded)) as { exp?: number };
    return typeof payload.exp === "number" ? payload.exp * 1000 : null;
  } catch {
    return null;
  }
}
