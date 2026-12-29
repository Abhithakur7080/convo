import type { Metadata } from "next";
import type { ReactNode } from "react";
import Providers from "@/components/Providers";
import "./globals.css";

export const metadata: Metadata = {
  title: "Convo",
  description:
    "Private real-time messaging app with direct chats, channels, Status updates, and Reels",
  keywords: ["Convo", "Chat", "Messaging", "Channels", "Status", "Reels"],
  authors: [{ name: "Abhijeet kumar" }],
  icons: {
    icon: [
      { url: "/logo.svg", type: "image/svg+xml" },
      { url: "/logo-brand.jpg", type: "image/jpeg" },
    ],
    apple: "/logo-brand.jpg",
  },
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
