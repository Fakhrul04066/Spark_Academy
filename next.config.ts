import type { NextConfig } from "next";
const config: NextConfig = {
  distDir: process.env.SPARK_BUILD_DIR || ".next",
  serverExternalPackages: ["@prisma/client", "@prisma/adapter-pg", "bcryptjs"],
  outputFileTracingIncludes: {
    "/*": ["./node_modules/pg-cloudflare/dist/**/*"],
  },
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Content-Security-Policy", value: "object-src 'none'; base-uri 'self'; frame-ancestors 'none'" },
        ],
      },
    ];
  },
};
export default config;
