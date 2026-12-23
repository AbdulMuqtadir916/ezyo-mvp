import { withSentryConfig } from "@sentry/nextjs/config";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  // The team writes AGENTS.md. Stop `next dev` from adding its own rules to it.
  agentRules: false,
  experimental: { agentUpgrade: false },
  // Bundle it. Loaded as a separate package, it fails on Vercel with
  // ERR_REQUIRE_ESM, although it works on a laptop.
  transpilePackages: ["firebase-admin"],
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default withSentryConfig(nextConfig, {
  silent: !process.env.CI,
  telemetry: false,
  // Uploading source maps needs all three. Without them the build still works,
  // and Sentry shows minified stack traces.
  sourcemaps: {
    disable: !(
      process.env.SENTRY_AUTH_TOKEN &&
      process.env.SENTRY_ORG &&
      process.env.SENTRY_PROJECT
    ),
  },
});
