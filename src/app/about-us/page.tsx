import type { Metadata } from "next";
import {
  Clapperboard,
  Lock,
  MessageSquareText,
  Moon,
  Paperclip,
  Search,
  Sparkles,
  Users,
} from "lucide-react";
import ConvoLogo from "@/components/ConvoLogo";
import { Card, CardContent } from "@/components/ui/card";

export const metadata: Metadata = {
  title: "About Convo",
  description:
    "Learn about Convo features: direct messages, group channels, end-to-end encrypted chats, voice & video calls, 24-hour Status updates, Reels, and custom themes.",
  alternates: { canonical: "/about-us" },
  openGraph: {
    title: "About Convo",
    description:
      "Fast, private messaging with direct chats, group channels, calls, Status updates, Reels, and illustrated themes.",
    url: "/about-us",
  },
};

const FEATURES = [
  {
    icon: Users,
    title: "Direct Messages & Channels",
    description:
      "Start a one-on-one conversation with anyone in your community or join group channels for every topic.",
  },
  {
    icon: MessageSquareText,
    title: "Real-Time Conversations",
    description:
      "Instant message delivery with read receipts, day dividers, quick emoji reactions, and smooth scrolling.",
  },
  {
    icon: Sparkles,
    title: "24-Hour Status Updates",
    description:
      "Share thoughts or photos with friends that stay visible for 24 hours and show who viewed them.",
  },
  {
    icon: Clapperboard,
    title: "Reels",
    description:
      "Discover and share short videos and photo moments with likes and live comments.",
  },
  {
    icon: Lock,
    title: "End-to-End Encrypted",
    description:
      "Your messages and shared photos stay private. Lock any room with a personal passphrase and share an invite link.",
  },
  {
    icon: Paperclip,
    title: "Photo Sharing & Preview",
    description:
      "Preview photos before sending and tap any image in chat to open it full screen.",
  },
  {
    icon: Search,
    title: "Instant Search",
    description:
      "Find any person, channel, or past message in seconds without losing your place.",
  },
  {
    icon: Moon,
    title: "Light & Dark Themes",
    description:
      "Switch smoothly between crisp light and comfortable dark themes whenever you like.",
  },
];

export default function AboutUsPage() {
  return (
    <div className="wa-wallpaper min-h-full w-full overflow-y-auto p-4 sm:p-8">
      <div className="mx-auto max-w-4xl space-y-6">
        <Card className="border-wa-divider bg-card shadow-sm">
          <CardContent className="flex flex-col items-center gap-3 p-8 text-center">
            <ConvoLogo size={68} variant="badge" />
            <h1 className="text-3xl font-light tracking-tight text-foreground">
              About Convo
            </h1>
            <p className="max-w-xl text-sm leading-relaxed text-muted-foreground">
              A simple, fast, and private way to stay connected with your
              people — chat one-on-one, hang out in channels, share daily Status
              updates, and explore Reels.
            </p>
          </CardContent>
        </Card>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {FEATURES.map(({ icon: Icon, title, description }) => (
            <Card key={title} className="border-wa-divider bg-card shadow-xs">
              <CardContent className="flex gap-4 p-5">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-wa-green/12 text-wa-green">
                  <Icon className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="text-sm font-semibold text-foreground">
                    {title}
                  </h2>
                  <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                    {description}
                  </p>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    </div>
  );
}
