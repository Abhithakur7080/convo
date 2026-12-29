import type { Metadata } from "next";
import LoginForm from "./LoginForm";

export const metadata: Metadata = {
  title: "Sign in",
  description:
    "Sign in to Convo to access your private chats, group channels, voice and video calls, Status updates, and Reels.",
  alternates: { canonical: "/login" },
  openGraph: {
    title: "Sign in to Convo",
    description:
      "Access your private encrypted chats, calls, channels, Status updates, and Reels on Convo.",
    url: "/login",
  },
};

export default function LoginPage() {
  return <LoginForm />;
}
