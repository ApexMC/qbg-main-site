import type { NextConfig } from "next";

const nextConfig: NextConfig = {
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
};

export default nextConfig;
