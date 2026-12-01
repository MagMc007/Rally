import type { NextConfig } from "next";

/**
 * Resolves the API origin from NEXT_PUBLIC_API_URL for CSP connect-src.
 *
 * @returns {string} Origin string or fallback localhost API origin
 */
function resolveApiOrigin(): string {
  const raw = process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000";
  try {
    return new URL(raw).origin;
  } catch {
    return "http://localhost:5000";
  }
}

/**
 * Resolves allowed Chapa checkout origins from NEXT_PUBLIC_ALLOWED_CHECKOUT_HOSTS.
 *
 * @returns {string[]} List of https:// origins for CSP form-action/connect-src
 */
function resolveCheckoutOrigins(): string[] {
  const raw = process.env.NEXT_PUBLIC_ALLOWED_CHECKOUT_HOSTS || "checkout.chapa.co";
  return raw
    .split(",")
    .map((host) => host.trim())
    .filter(Boolean)
    .map((host) => (host.startsWith("https://") ? host : `https://${host}`));
}

const apiOrigin = resolveApiOrigin();
const checkoutOrigins = resolveCheckoutOrigins();
const devLoopbackOrigin =
  process.env.NODE_ENV !== "production" && apiOrigin.includes("localhost")
    ? apiOrigin.replace("localhost", "127.0.0.1")
    : "";

const contentSecurityPolicy = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline' 'unsafe-eval'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' https: data: blob:",
  "font-src 'self' data:",
  `connect-src 'self' ${apiOrigin} ${devLoopbackOrigin} ${checkoutOrigins.join(" ")}`.replace(/\s+/g, " "),
  `form-action 'self' ${checkoutOrigins.join(" ")}`,
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "object-src 'none'",
].join("; ");

const nextConfig: NextConfig = {
  allowedDevOrigins: ["192.168.137.1"],
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  /**
   * Applies strict security and CSP headers to all rendered routes.
   *
   * @returns {Promise<Array<{ source: string; headers: Array<{ key: string; value: string }> }>>}
   */
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          { key: "Content-Security-Policy", value: contentSecurityPolicy },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          {
            key: "Permissions-Policy",
            value: "camera=(self), microphone=(), geolocation=()",
          },
        ],
      },
    ];
  },
};

export default nextConfig;
