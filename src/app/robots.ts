import type { MetadataRoute } from "next";
import { absoluteUrl } from "@/lib/seo";

// Private pages are not listed here: a blocked page can still appear in results by its address.
// They send "noindex" instead (next.config.ts), which search engines must be able to read.
export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/", disallow: "/api/" },
    sitemap: absoluteUrl("/sitemap.xml"),
  };
}
