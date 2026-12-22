import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Keep the dev-only "N" badge away from the sidebar's account chip.
  devIndicators: { position: "bottom-right" },
  // PGlite ships WASM and reads files from its package dir; postgres-js and nodemailer use
  // net sockets. They stay outside the server bundle.
  serverExternalPackages: ["@electric-sql/pglite", "postgres", "nodemailer", "@polar-sh/sdk"],
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          // Nobody may put Pilott inside their own page and trick someone into clicking on it.
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Content-Security-Policy", value: "frame-ancestors 'none'" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        ],
      },
      // The offline helper must be checked on every visit, or an old one could stay for a day.
      { source: "/sw.js", headers: [{ key: "Cache-Control", value: "no-cache, no-store, must-revalidate" }] },
    ];
  },
  experimental: {
    // A link or a Save pressed without a connection waits and goes through once it is back.
    useOffline: true,
    // proxy.ts reads each request first and would cut one off at 10 MB without saying so.
    proxyClientMaxBodySize: "20mb",
    serverActions: {
      // CSV rosters can be a few MB.
      bodySizeLimit: "20mb",
    },
    // Dynamic pages otherwise refetch on every click. A short client cache makes the
    // next tap on a page you just opened instant; a mutation still refreshes that page.
    // `static` covers pages fetched ahead by hovering a sidebar link: kept a minute, not five.
    staleTimes: { dynamic: 30, static: 60 },
  },
};

export default nextConfig;
