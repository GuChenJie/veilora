import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

const withNextIntl = createNextIntlPlugin();

export default withNextIntl({
  poweredByHeader: false,
  // Keep Next and next-intl rewrites on the same internal origin: do not
  // normalize the loopback hostname from 127.0.0.1 to localhost.
  skipProxyUrlNormalize: true,
  // Veilora maintains the translated Next.js instructions in AGENTS.md.
  agentRules: false,
  experimental: { agentUpgrade: false, proxyClientMaxBodySize: "25mb" },
  async rewrites() {
    const origin = (
      process.env.API_INTERNAL_ORIGIN ?? "http://127.0.0.1:45171"
    ).replace(/\/$/, "");
    return [
      {
        source: "/api/admin/:path*",
        destination: `${origin}/api/admin/:path*`,
      },
      { source: "/api/public/tags", destination: `${origin}/api/public/tags` },
    ];
  },
} satisfies NextConfig);
