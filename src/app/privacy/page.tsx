import type { Metadata } from "next";
import Link from "next/link";
import LegalLayout, { type LegalSection } from "@/components/LegalLayout";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description:
    "How Convo collects, protects, and handles your personal information, encrypted conversations, calls, and shared media.",
  alternates: { canonical: "/privacy" },
  openGraph: {
    title: "Privacy Policy — Convo",
    description:
      "How Convo protects your account, private messages, calls, and media.",
    url: "/privacy",
  },
};

const SECTIONS: LegalSection[] = [
  {
    id: "overview",
    title: "Overview",
    body: (
      <>
        <p>
          Your privacy is central to Convo. This Privacy Policy explains what
          information we collect when you use Convo messaging, voice and video
          calls, Status updates, Reels, and Channels, how we use it, and the
          controls available to you.
        </p>
        <p>
          By creating an account or using Convo, you agree to the practices
          described in this policy.
        </p>
      </>
    ),
  },
  {
    id: "information-we-collect",
    title: "Information We Collect",
    body: (
      <>
        <p>We collect only the information needed to provide the service:</p>
        <ul className="list-disc space-y-1.5 pl-5">
          <li>
            <strong className="text-foreground">Account information:</strong>{" "}
            Your display name, email address, hashed password, profile photo,
            and optional About bio.
          </li>
          <li>
            <strong className="text-foreground">Activity &amp; presence:</strong>{" "}
            Online status, last seen timestamps, typing indicators, call history
            metadata (such as call time, type, and participants), and basic
            account settings.
          </li>
          <li>
            <strong className="text-foreground">Shared content:</strong>{" "}
            Messages, photos, Status updates, Reels, Channel posts, comments,
            reactions, and support or safety reports you choose to submit.
          </li>
          <li>
            <strong className="text-foreground">Device preferences:</strong>{" "}
            Local browser preferences such as light/dark mode, chat themes,
            wallpapers, muted chats, favourites, starred messages, and read
            status.
          </li>
        </ul>
      </>
    ),
  },
  {
    id: "encryption",
    title: "Message Privacy & Encryption",
    body: (
      <>
        <p>
          Direct and group chat messages and shared chat photos are designed
          with end-to-end encryption so only participants with the matching room
          key can read them.
        </p>
        <p>
          When you set a custom room passphrase or invite link key, that key
          remains on your device and is not stored on our servers. If you lose a
          custom passphrase, encrypted messages locked with it cannot be
          recovered.
        </p>
      </>
    ),
  },
  {
    id: "calls-and-media",
    title: "Calls, Live Streams, Status & Reels",
    body: (
      <>
        <p>
          Direct audio and video calls are private to the two people in the
          conversation. Group calls and live streams are visible to members of
          that room. Call media travels directly between participants wherever
          supported.
        </p>
        <p>
          Status updates automatically expire after 24 hours. Reels and public
          Channel updates are visible to signed-in members of Convo until you
          delete them.
        </p>
      </>
    ),
  },
  {
    id: "how-we-use",
    title: "How We Use Information",
    body: (
      <ul className="list-disc space-y-1.5 pl-5">
        <li>Deliver messages, reactions, calls, Status updates, and Reels.</li>
        <li>Authenticate your account and protect against unauthorized access.</li>
        <li>Display online presence, typing indicators, and last seen details.</li>
        <li>Investigate safety reports and respond to support inquiries.</li>
        <li>Maintain reliability, performance, and user experience.</li>
      </ul>
    ),
  },
  {
    id: "sharing",
    title: "Information Sharing",
    body: (
      <>
        <p>
          We do <strong className="text-foreground">not</strong> sell your
          personal information or display third-party behavioral ads. We share
          information only when:
        </p>
        <ul className="list-disc space-y-1.5 pl-5">
          <li>You choose to communicate or share content with other members.</li>
          <li>Service providers help us operate hosting or delivery securely.</li>
          <li>Required by applicable law or to protect user safety.</li>
        </ul>
      </>
    ),
  },
  {
    id: "retention",
    title: "Retention & Disappearing Messages",
    body: (
      <p>
        You can enable disappearing messages (24 hours, 7 days, or 90 days) in
        any conversation to limit how long messages remain visible. You can also
        delete individual messages, clear an entire chat, delete Status updates,
        delete Reels, or clear your call history at any time.
      </p>
    ),
  },
  {
    id: "your-controls",
    title: "Your Privacy Controls",
    body: (
      <ul className="list-disc space-y-1.5 pl-5">
        <li>Update your profile photo, display name, and About bio in Settings.</li>
        <li>Block or unblock contacts and submit safety reports anytime.</li>
        <li>Export a copy of any conversation from the chat menu.</li>
        <li>Mute notifications, manage favourites, and customize privacy toggles.</li>
        <li>
          Clear local browser storage anytime to reset locally stored theme and
          chat preferences.
        </li>
      </ul>
    ),
  },
  {
    id: "security",
    title: "Cookies & Security",
    body: (
      <p>
        Convo uses secure, HTTP-only session cookies solely to keep you signed
        in. Passwords are stored using salted cryptographic hashing. While no
        online service can guarantee absolute security, we continuously apply
        safeguards to protect your account and data.
      </p>
    ),
  },
  {
    id: "updates-and-contact",
    title: "Policy Updates & Contact",
    body: (
      <p>
        We may update this Privacy Policy as Convo evolves. Continued use of
        Convo after changes take effect means you accept the updated policy. For
        questions or privacy requests, please reach out through{" "}
        <Link href="/contact-us" className="font-medium text-wa-green hover:underline">
          Contact Support
        </Link>
        .
      </p>
    ),
  },
];

export default function PrivacyPage() {
  return (
    <LegalLayout
      title="Privacy Policy"
      subtitle="Clear, straightforward details on how Convo handles your account, private conversations, calls, and shared media."
      lastUpdated="December 30, 2026"
      sections={SECTIONS}
      activePath="/privacy"
    />
  );
}
