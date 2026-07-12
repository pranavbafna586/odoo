import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Hide the on-screen dev indicator ("N" badge) — it only shows in dev and can
  // overlap mobile content while testing. Never appears in production anyway.
  devIndicators: false,
};

export default nextConfig;
