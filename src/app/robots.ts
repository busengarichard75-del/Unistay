// src/app/robots.ts
import type { MetadataRoute } from "next";

const SITE_URL = process.env.NEXT_PUBLIC_APP_URL || "https://pezazm.com";

export default function robots(): MetadataRoute.Robots {
  // Shared disallow list — applied to everyone
  const privateRoutes = [
    "/api/",
    "/admin",
    "/dashboard",
    "/login",
    "/signup",
    "/forgot-password",
    "/verify/",
    "/booking/",
    "/saved",
    "/library/new",
    "/library/my-uploads",
    "/library/admin",
    "/find-my-best-house/",
  ];

  return {
    rules: [
      {
        // Every crawler (Google, Bing, everything)
        userAgent: "*",
        allow: "/",
        disallow: privateRoutes,
      },
      {
        // ⭐ AI crawlers get EXACTLY the same access as Google/Bing.
        // This is the correct pattern — they should see your full public site.
        userAgent: [
          "GPTBot",           // OpenAI training
          "OAI-SearchBot",    // ChatGPT search citations
          "ChatGPT-User",     // Live fetch when user asks ChatGPT
          "ClaudeBot",        // Anthropic training (renamed from Claude-Web)
          "Claude-User",      // Live fetch when user asks Claude
          "PerplexityBot",    // Perplexity citations
          "Googlebot",        // Google Search + AI Overviews
          "Google-Extended",  // Gemini training + AI Overviews
          "Bingbot",          // Bing + Copilot
          "Applebot-Extended",// Apple Intelligence
          "CCBot",            // Common Crawl (feeds many AI datasets)
        ],
        allow: "/",
        disallow: privateRoutes,
      },
    ],
    sitemap: `${SITE_URL}/sitemap.xml`,
    host: SITE_URL,
  };
}