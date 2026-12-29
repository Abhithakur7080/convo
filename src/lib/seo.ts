import type { Metadata } from "next";

export const SITE_NAME = "Convo";
export const SITE_TAGLINE = "Private Real-Time Messaging, Calls, Channels & Reels";
export const SITE_DESCRIPTION =
  "Convo is a private, real-time messaging web app with end-to-end encrypted direct chats and group rooms, HD voice and video calls, live streaming, broadcast channels, 24-hour Status updates, and Reels.";

export const SEO_KEYWORDS: string[] = [
  "Convo",
  "Convo chat",
  "Convo messaging app",
  "private messaging app",
  "real-time chat web app",
  "end-to-end encrypted chat",
  "encrypted messaging",
  "direct messages",
  "group chat rooms",
  "broadcast channels",
  "browser voice call",
  "video calling web app",
  "WebRTC group call",
  "live streaming chat",
  "24-hour status updates",
  "short video reels",
  "custom chat themes",
  "illustrated chat wallpapers",
  "WhatsApp Web alternative",
  "secure online chat",
  "disappearing messages",
  "instant messaging platform",
];

export function getSiteUrl(): string {
  const explicit = process.env.NEXT_PUBLIC_APP_URL?.trim();
  if (explicit) {
    return explicit.replace(/\/+$/, "");
  }
  const vercelProd = process.env.VERCEL_PROJECT_PRODUCTION_URL?.trim();
  if (vercelProd) {
    return `https://${vercelProd.replace(/^https?:\/\//, "").replace(/\/+$/, "")}`;
  }
  const vercelUrl = process.env.VERCEL_URL?.trim();
  if (vercelUrl) {
    return `https://${vercelUrl.replace(/^https?:\/\//, "").replace(/\/+$/, "")}`;
  }
  return "http://localhost:3000";
}

export const NO_INDEX_ROBOTS: Metadata["robots"] = {
  index: false,
  follow: false,
  nocache: true,
  googleBot: {
    index: false,
    follow: false,
    noimageindex: true,
  },
};

export function buildJsonLd() {
  const url = getSiteUrl();
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebSite",
        name: SITE_NAME,
        url,
        description: SITE_DESCRIPTION,
      },
      {
        "@type": "WebApplication",
        name: SITE_NAME,
        url,
        applicationCategory: "CommunicationApplication",
        operatingSystem: "All",
        browserRequirements: "Requires JavaScript and modern web browser",
        description: SITE_DESCRIPTION,
        featureList: [
          "End-to-end encrypted direct and group messaging",
          "Audio calls, video calls, and group live streaming",
          "One-way broadcast Channels with emoji reactions",
          "24-hour Status updates with viewer tracking",
          "Vertical Reels feed with likes and comments",
          "Illustrated chat themes and custom bubble palettes",
          "Disappearing messages, reply, edit, forward, react, and star",
        ],
        offers: {
          "@type": "Offer",
          price: "0",
          priceCurrency: "USD",
        },
      },
    ],
  };
}
