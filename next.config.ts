import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  images: {
    remotePatterns: [
      {
        protocol: "https",
        // Matches any Supabase project storage URL:
        // e.g. <project-ref>.supabase.co
        hostname: "*.supabase.co",
        pathname: "/storage/v1/object/public/**",
      },
    ],
  },
  experimental: {
    serverActions: {
      // Server Actions are stable in Next.js 14+ and enabled by default.
      // Increase the body size limit if you need to handle larger payloads
      // (e.g. file uploads through Server Actions).
      bodySizeLimit: "2mb",
    },
  },
};

export default nextConfig;
