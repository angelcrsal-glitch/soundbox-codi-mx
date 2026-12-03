import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  allowedDevOrigins: [
    "192.168.100.68",
    "192.168.100.152",
    "192.168.*.*",
    "localhost",
    "127.0.0.1",
  ],
};

export default nextConfig;
