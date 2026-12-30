import type { NextConfig } from "next";

// The API server (NestJS on Render). Browsers never call it directly: since
// 30 Dec 2026 networks in Egypt (Etisalat, the school's) can't reach Render's
// *.onrender.com addresses, while leadersintcollege.com still works. So every
// page calls /backend/... on the site itself, and this Next.js server passes
// it on to the API from Render's side (see rewrites below).
const BACKEND_URL = (
  process.env.BACKEND_URL || "https://leaders-bf42.onrender.com"
).replace(/\/+$/, "");

const nextConfig: NextConfig = {
  // Wins over the NEXT_PUBLIC_API_URL set on Render (Next.js applies this
  // after the environment), so `${process.env.NEXT_PUBLIC_API_URL}/x` in the
  // pages becomes /backend/x.
  env: {
    NEXT_PUBLIC_API_URL: "/backend",
  },
  async rewrites() {
    return [
      { source: "/backend/:path*", destination: `${BACKEND_URL}/:path*` },
    ];
  },
  experimental: {
    // Uploads (CVs, application files) and emails can take a while: wait up
    // to 2 minutes for the API instead of the default 30 s.
    proxyTimeout: 120_000,
  },
  images: {
    unoptimized: true, // 🚀 Disable Next.js image optimization
  },
  // Photos and the home page video: browsers keep them for a week instead of
  // asking the server again on every visit (the default is max-age=0).
  async headers() {
    return [
      {
        source: "/assets/img/:path*",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=604800, stale-while-revalidate=86400",
          },
        ],
      },
    ];
  },
};

export default nextConfig;
