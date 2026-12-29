import type { MetadataRoute } from "next";
import { getSiteUrl } from "@/lib/seo";

export default function robots(): MetadataRoute.Robots {
  const siteUrl = getSiteUrl();

  return {
    rules: [
      {
        userAgent: "*",
        allow: ["/", "/login", "/register", "/about-us", "/privacy", "/terms"],
        disallow: [
          "/api/",
          "/calls",
          "/channels",
          "/people",
          "/reels",
          "/settings",
          "/status",
          "/contact-us",
        ],
      },
    ],
    sitemap: `${siteUrl}/sitemap.xml`,
    host: siteUrl,
  };
}
