import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Keep the dev-only "N" badge away from the sidebar's account chip.
  devIndicators: { position: "bottom-right" },
  // PGlite ships WASM and reads files from its package dir; postgres-js and nodemailer use
  // net sockets. They stay outside the server bundle.
  serverExternalPackages: ["@electric-sql/pglite", "postgres", "nodemailer", "@polar-sh/sdk"],
  experimental: {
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
