import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/seo";

/** Robots qui doivent pouvoir explorer et indexer le site public. */
const SEARCH_BOTS = [
  "Googlebot",
  "Googlebot-Image",
  "Google-InspectionTool",
  "Bingbot",
  "DuckDuckBot",
  "YandexBot",
  "Baiduspider",
  "Applebot",
  "Slurp",
  "Sogou web spider",
];

/** Zones privées, jamais indexables. */
const PRIVATE = ["/admin", "/api", "/*?_rsc="];

/**
 * robots.txt :
 * - les moteurs de recherche sont explicitement autorisés sur tout le site public ;
 * - /admin (et ses sous-routes, dont /admin/api) ainsi que /api sont interdits ;
 * - les URLs de prefetch React Server Components (?_rsc=…) sont exclues ;
 * - le sitemap est déclaré pour la Search Console.
 */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      ...SEARCH_BOTS.map((userAgent) => ({
        userAgent,
        allow: "/",
        disallow: PRIVATE,
      })),
      {
        userAgent: "*",
        allow: "/",
        disallow: PRIVATE,
      },
    ],
    sitemap: `${SITE_URL}/sitemap.xml`,
    host: SITE_URL,
  };
}
