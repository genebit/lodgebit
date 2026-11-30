import type { NextConfig } from "next";

// eslint-disable-next-line @typescript-eslint/no-require-imports
const withPWA = require("next-pwa")({
  dest: "public",
  register: true,
  skipWaiting: true,
  disable: process.env.NODE_ENV === "development",
  runtimeCaching: [
    {
      urlPattern: /^https:\/\/.*\.supabase\.co\/rest\/v1\/bookings/,
      handler: "NetworkFirst",
      options: {
        cacheName: "bookings-cache",
        expiration: { maxAgeSeconds: 300 },
      },
    },
    {
      urlPattern: /^https:\/\/.*\.supabase\.co\/storage\/v1\/object\/sign/,
      handler: "NetworkOnly",
    },
  ],
});

const nextConfig: NextConfig = {
  turbopack: {},
  // The share-image route reads its fonts from disk; make sure they ship with the function.
  outputFileTracingIncludes: {
    "/api/share/performance": ["./src/assets/fonts/**"],
  },
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "*.supabase.co",
      },
    ],
  },
};

export default withPWA(nextConfig);
