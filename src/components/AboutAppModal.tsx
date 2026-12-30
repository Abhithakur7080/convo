"use client";

import Link from "next/link";
import {
  ChevronRight,
  FileText,
  Info,
  Mail,
  ShieldCheck,
  X,
} from "lucide-react";
import ConvoLogo from "@/components/ConvoLogo";

interface AboutAppModalProps {
  open: boolean;
  onClose: () => void;
}

const INFO_LINKS = [
  {
    href: "/about-us",
    label: "About Us",
    desc: "Learn about Convo and our mission",
    icon: Info,
  },
  {
    href: "/privacy",
    label: "Privacy Policy",
    desc: "How we protect your encrypted chats and data",
    icon: ShieldCheck,
  },
  {
    href: "/terms",
    label: "Terms & Conditions",
    desc: "Rules, usage terms, and responsibilities",
    icon: FileText,
  },
  {
    href: "/contact-us",
    label: "Contact Us",
    desc: "Support, feedback, and inquiries",
    icon: Mail,
  },
];

const AboutAppModal = ({ open, onClose }: AboutAppModalProps) => {
  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="About Convo"
      onClick={onClose}
      className="fixed inset-0 z-50 flex animate-fade-in items-end justify-center bg-black/55 p-0 backdrop-blur-[1px] sm:items-center sm:p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-sm animate-slide-up rounded-t-3xl border border-wa-divider bg-card px-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] pt-3 shadow-2xl sm:animate-scale-up-center sm:rounded-2xl sm:p-5"
      >
        <div
          aria-hidden="true"
          className="mx-auto mb-3 h-1 w-10 rounded-full bg-wa-divider sm:hidden"
        />

        <div className="mb-4 flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <ConvoLogo size={44} variant="badge" className="shrink-0" />
            <div>
              <h2 className="text-lg font-bold leading-tight text-foreground">
                Convo
              </h2>
              <p className="text-xs text-muted-foreground">
                End-to-end encrypted messaging &amp; calls
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="rounded-full p-1 text-wa-icon transition hover:bg-wa-active hover:text-foreground"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mb-3 rounded-xl border border-wa-divider bg-wa-panel/60 px-3.5 py-2.5 text-xs text-muted-foreground">
          Private real-time chats, group rooms, voice/video calls, screen
          sharing, Status, Channels, and Reels — built with AES-256-GCM
          end-to-end encryption.
        </div>

        <nav className="space-y-1">
          {INFO_LINKS.map(({ href, label, desc, icon: Icon }) => (
            <Link
              key={href}
              href={href}
              onClick={onClose}
              className="flex items-center gap-3 rounded-xl px-3 py-2.5 transition hover:bg-wa-hover active:scale-[0.99]"
            >
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-wa-green/12 text-wa-green">
                <Icon className="h-4 w-4" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium text-foreground">{label}</p>
                <p className="truncate text-[11px] text-muted-foreground">
                  {desc}
                </p>
              </div>
              <ChevronRight className="h-4 w-4 shrink-0 text-wa-icon" />
            </Link>
          ))}
        </nav>

        <p className="mt-4 text-center text-[11px] text-muted-foreground">
          © {new Date().getFullYear()} Convo
        </p>
      </div>
    </div>
  );
};

export default AboutAppModal;
