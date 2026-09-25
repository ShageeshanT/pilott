import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // PGlite ships WASM and reads files from its package dir; postgres-js uses net sockets.
  // Both must stay outside the server bundle.
  serverExternalPackages: ["@electric-sql/pglite", "postgres"],
  experimental: {
    serverActions: {
      // CSV rosters can be a few MB.
      bodySizeLimit: "20mb",
    },
  },
};

export default nextConfig;
