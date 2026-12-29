import type { Metadata } from "next";
import RegisterForm from "./RegisterForm";

export const metadata: Metadata = {
  title: "Create Account",
  description:
    "Create a free Convo account for private real-time messaging, encrypted group rooms, voice and video calls, Status updates, and Reels.",
  alternates: { canonical: "/register" },
  openGraph: {
    title: "Create your Convo account",
    description:
      "Join Convo for fast, private messaging, calls, broadcast channels, Status updates, and Reels.",
    url: "/register",
  },
};

export default function RegisterPage() {
  return <RegisterForm />;
}
