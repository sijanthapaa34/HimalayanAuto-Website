import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
  typescript: {
    ignoreBuildErrors: true,
  },
  reactStrictMode: false,
  /**
   * Backend proxying is handled by the route handler at
   * `src/app/bapi/[...path]/route.ts` (strips the browser Origin header so the
   * Spring CORS allowlist never rejects preview origins).
   */
};

export default nextConfig;
