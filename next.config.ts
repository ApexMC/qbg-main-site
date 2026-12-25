import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  poweredByHeader: false,
  experimental: {
    agentUpgrade: "security",
  },
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "srsntfksbi7e9pli.public.blob.vercel-storage.com",
        port: "",
        pathname: "/images/**",
        search: "",
      },
      {
        protocol: "https",
        hostname: "image.mux.com",
        port: "",
        pathname: "/7yxtEMvn1sGKoc00eCO64HcL5drgzxliek02oTYLiljhU/thumbnail.jpg",
        search: "?time=8",
      },
    ],
  },
  headers() {
    return [
      {
        source: "/:path*",
        headers: [
          // Only this site may put its pages in a frame, so nobody can overlay the account or billing pages.
          { key: "Content-Security-Policy", value: "frame-ancestors 'self'; base-uri 'self'; object-src 'none'" },
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
        ],
      },
      {
        // This address carries a one-time Stripe code. The last matching header wins.
        source: "/api/stripe/connect/callback",
        headers: [{ key: "Referrer-Policy", value: "no-referrer" }],
      },
    ];
  },
};

export default nextConfig;
