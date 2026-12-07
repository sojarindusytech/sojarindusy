import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Invoice PDFs read Roboto from disk at render time; make sure it ships with the route.
  outputFileTracingIncludes: {
    "/api/invoices/[id]/pdf": ["./src/assets/fonts/**"],
    "/api/quotes/[id]/pdf": ["./src/assets/fonts/**"],
    "/api/payments/[id]/pdf": ["./src/assets/fonts/**"],
    // Kept out of public/: served only after contact details are given.
    "/api/brochure": ["./src/assets/docs/**"],
  },
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "egtimyfpruzbmscnglxs.supabase.co",
      },
      {
        protocol: "https",
        hostname: "images.unsplash.com",
      },
    ],
  },
  experimental: {
    serverActions: {
      // Largest upload is a product datasheet (capped at 20 MB in the action); 500 MB let anyone post huge bodies.
      bodySizeLimit: "25mb",
    },
  },
  async rewrites() {
    return [
      {
        source: "/products/:category+/:slug",
        destination: "/products/:slug",
      },
      {
        source: "/categories/:path+/:slug",
        destination: "/categories/:slug",
      },
    ];
  },
};

export default nextConfig;
