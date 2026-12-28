import type { NextConfig } from "next";

const config: NextConfig = {
  poweredByHeader: false,
  agentRules: false,
  experimental: { agentUpgrade: false },
  htmlLimitedBots: /.*/,
  async rewrites() {
    return [
      {
        source: "/api/public/:path*",
        destination: `${process.env.API_INTERNAL_ORIGIN ?? "http://127.0.0.1:45171"}/api/public/:path*`,
      },
    ];
  },
};
export default config;
