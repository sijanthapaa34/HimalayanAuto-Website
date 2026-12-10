import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
  typescript: {
    ignoreBuildErrors: true,
  },
  reactStrictMode: false,
  async headers() {
    return [
      // Keep internal API surfaces out of search indexes (belt and braces
      // alongside the robots.txt disallow rules in src/app/robots.ts).
      { source: '/api/:path*', headers: [{ key: 'X-Robots-Tag', value: 'noindex, nofollow' }] },
      { source: '/bapi/:path*', headers: [{ key: 'X-Robots-Tag', value: 'noindex, nofollow' }] },
    ];
  },
  /**
   * Backend proxying is handled by the route handler at
   * `src/app/bapi/[...path]/route.ts` (strips the browser Origin header so the
   * Spring CORS allowlist never rejects preview origins).
   */
};

export default nextConfig;
