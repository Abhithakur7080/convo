import type { Metadata } from "next";
import Link from "next/link";
import LegalLayout, { type LegalSection } from "@/components/LegalLayout";

export const metadata: Metadata = {
  title: "Terms & Conditions",
  description:
    "Terms and conditions governing the use of Convo messaging, calls, live streaming, Status updates, Reels, and Channels.",
  alternates: { canonical: "/terms" },
  openGraph: {
    title: "Terms & Conditions — Convo",
    description:
      "Community guidelines and terms governing the use of Convo.",
    url: "/terms",
  },
};

const SECTIONS: LegalSection[] = [
  {
    id: "acceptance",
    title: "Acceptance of Terms",
    body: (
      <p>
        By accessing or using Convo, you agree to be bound by these Terms &amp;
        Conditions and our{" "}
        <Link href="/privacy" className="font-medium text-wa-green hover:underline">
          Privacy Policy
        </Link>
        . If you do not agree with any part of these terms, please discontinue
        using the service.
      </p>
    ),
  },
  {
    id: "accounts",
    title: "Accounts & Security",
    body: (
      <ul className="list-disc space-y-1.5 pl-5">
        <li>
          You must provide accurate information when creating your account and
          keep your login credentials confidential.
        </li>
        <li>
          You are responsible for all activity conducted through your account.
        </li>
        <li>
          Notify us promptly through Contact Support if you suspect unauthorized
          access to your account.
        </li>
      </ul>
    ),
  },
  {
    id: "acceptable-use",
    title: "Acceptable Use & Community Safety",
    body: (
      <>
        <p>You agree to use Convo respectfully and lawfully. You must not:</p>
        <ul className="list-disc space-y-1.5 pl-5">
          <li>Send spam, scams, phishing links, or unsolicited bulk messages.</li>
          <li>Harass, threaten, impersonate, or abuse other members.</li>
          <li>
            Share illegal, harmful, violent, or sexually explicit content
            without consent.
          </li>
          <li>
            Attempt to disrupt, scrape, reverse-engineer, or bypass platform
            security or privacy boundaries.
          </li>
        </ul>
      </>
    ),
  },
  {
    id: "communications",
    title: "Direct Chats, Groups & Channels",
    body: (
      <p>
        Convo enables direct messages, group conversations, and one-way
        broadcast Channels. Channel creators are responsible for the updates
        they publish. Group members should respect room topics, privacy
        settings, and custom encryption keys shared within a group.
      </p>
    ),
  },
  {
    id: "calls-streaming",
    title: "Calls & Live Streaming",
    body: (
      <p>
        Voice calls, video calls, and live streams are provided for real-time
        personal and community communication. Do not record, redistribute, or
        broadcast another person&apos;s voice, video, or shared screen without
        their explicit permission.
      </p>
    ),
  },
  {
    id: "content-ownership",
    title: "Your Content & License",
    body: (
      <p>
        You retain ownership of all messages, photos, Status updates, Reels, and
        Channel posts you create. By posting content on Convo, you grant us a
        limited, non-exclusive license to store, transmit, and display that
        content solely as needed to operate the service for your intended
        audience.
      </p>
    ),
  },
  {
    id: "moderation",
    title: "Reporting, Blocking & Enforcement",
    body: (
      <p>
        Members can block other users or submit safety reports directly from any
        chat menu. We reserve the right to remove content or suspend accounts
        that violate these terms or threaten community safety.
      </p>
    ),
  },
  {
    id: "availability",
    title: "Service Availability & Disclaimers",
    body: (
      <p>
        Convo is provided on an &ldquo;as is&rdquo; and &ldquo;as
        available&rdquo; basis. While we aim for reliable, uninterrupted access,
        we do not guarantee that the service will always be error-free or
        continuously available. We are not responsible for user-generated content
        or third-party links shared by members.
      </p>
    ),
  },
  {
    id: "liability",
    title: "Limitation of Liability",
    body: (
      <p>
        To the fullest extent permitted by law, Convo and its maintainers shall
        not be liable for indirect, incidental, special, or consequential
        damages arising from your use of, or inability to use, the service.
      </p>
    ),
  },
  {
    id: "changes-and-contact",
    title: "Changes to Terms & Contact",
    body: (
      <p>
        We may revise these Terms &amp; Conditions periodically. Significant
        updates will be reflected by the &ldquo;Last updated&rdquo; date above.
        If you have questions about these terms, please visit{" "}
        <Link href="/contact-us" className="font-medium text-wa-green hover:underline">
          Contact Support
        </Link>
        .
      </p>
    ),
  },
];

export default function TermsPage() {
  return (
    <LegalLayout
      title="Terms & Conditions"
      subtitle="The rules and guidelines that help keep Convo safe, respectful, and reliable for everyone."
      lastUpdated="December 30, 2026"
      sections={SECTIONS}
      activePath="/terms"
    />
  );
}
