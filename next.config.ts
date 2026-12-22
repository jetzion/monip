import { withPayload } from "@payloadcms/next/withPayload";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Two root layouts (site, admin) need a dedicated 404 for unmatched URLs.
  experimental: { globalNotFound: true },
  // Development only: lets a phone on the same Wi-Fi open the receipt scan page.
  allowedDevOrigins: ["192.168.*.*", "10.*.*.*", "172.*.*.*"],
  // Legacy URLs from www.monip-group.com.
  async redirects() {
    return [{ source: "/project-5", destination: "/about", permanent: true }];
  },
  images: {
    localPatterns: [{ pathname: "/api/media/file/**" }],
    // Matches the media files' 1-hour cache (payload.config.ts). Media URLs carry ?v=<_objectKey>
    // (lib/media/versioned-url.ts), so a new file never reuses an old cached image.
    minimumCacheTTL: 60 * 60,
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default withPayload(nextConfig, { devBundleServerPackages: false });
