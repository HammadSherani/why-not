import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  images: {
    // User photos are uploaded to Cloudinary.
    remotePatterns: [{ protocol: "https", hostname: "res.cloudinary.com" }],
  },
};

export default nextConfig;
