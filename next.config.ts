import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "export",
  typescript: {
    ignoreBuildErrors: true,
  },
  reactStrictMode: false,
  images: {
    unoptimized: true,
  },
  // Allow preview iframe to load dev resources cross-origin
  allowedDevOrigins: ["https://preview-chat-2e36b8b1-5da6-4321-843d-936d91cd7a8c.space-z.ai"],
};

export default nextConfig;
