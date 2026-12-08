import type { NextConfig } from "next";

/** Product pages of the old website (sojarindusy.com/product/...) and where they are now. */
const OLD_PRODUCTS = {
  "end-mills": "/products/end-mills",
  drills: "/products/drills",
  "oscillating-blades": "/products/oscillating-blades",
  "customized-carbide-wear-parts": "/products/carbide-parts",
};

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
    ];
  },
  async redirects() {
    return [
      // /categories/... was a second copy of the /products/... category pages.
      { source: "/categories/:path*", destination: "/products/:path*", permanent: true },
      // Old website: /product/Drills and its ~9,900 "/product/city/drills-manufacturer-in-surat" pages.
      ...Object.entries(OLD_PRODUCTS).flatMap(([slug, destination]) => [
        { source: `/product/${slug}`, destination, permanent: true },
        { source: `/product/:area(state|city|area)/:page(${slug}-manufacturer-in-.*)`, destination, permanent: true },
      ]),
      { source: "/product/:path*", destination: "/products", permanent: true },
    ];
  },
  // Account, checkout and staff pages stay out of search results (see app/robots.ts).
  async headers() {
    return [
      {
        source:
          "/:section(login|signup|forgot-password|reset-password|checkout|pending-approval|application-rejected|auth|admin|dashboard|manufacturer)/:path*",
        headers: [{ key: "X-Robots-Tag", value: "noindex" }],
      },
    ];
  },
};

export default nextConfig;
