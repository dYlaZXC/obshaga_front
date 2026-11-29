import type { MetadataRoute } from "next";

/** The landing is public; app pages carry their own noindex; the API is not for crawlers. */
export default function robots(): MetadataRoute.Robots {
  return { rules: { userAgent: "*", allow: "/", disallow: ["/api/"] } };
}
