import type { NextConfig } from "next";

/**
 * Proxies browser requests `/api/*` → Express (`PORT` defaults to 5000).
 * Without this, `NEXT_PUBLIC_API_URL=http://localhost:3000/api` hits Next (no route) → 404.
 *
 * Override with FINANCETRACKER_BACKEND_ORIGIN / BACKEND_URL if the API listens elsewhere (Docker, LAN).
 */
function backendOrigin(): string {
  const fromEnv =
    process.env.FINANCETRACKER_BACKEND_ORIGIN?.trim() ||
    process.env.BACKEND_URL?.trim() ||
    "";
  if (fromEnv.replace(/\/$/, ""))
    return fromEnv.replace(/\/$/, "");

  const port = process.env.BACKEND_PORT?.trim() || "5000";
  return `http://127.0.0.1:${port}`;
}

const nextConfig: NextConfig = {
  /**
   * Dev-only: allow accessing the dev server from these origins (LAN / phones).
   * Keep this list tight; do not use `*`.
   */
  allowedDevOrigins: ["192.168.220.35"],
  async rewrites() {
    const origin = backendOrigin();
    return [
      {
        source: "/api/:path*",
        destination: `${origin}/api/:path*`,
      },
    ];
  },
};

export default nextConfig;
