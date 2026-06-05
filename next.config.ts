import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  output: "standalone",
  serverExternalPackages: [
    "better-sqlite3",
    "better-auth",
    "kysely",
    "@better-auth/kysely-adapter",
  ],
};

export default nextConfig;
