import Link from "next/link";
import type { ReactNode } from "react";
import { ArrowLeft, Calendar, ShieldCheck } from "lucide-react";
import ConvoLogo from "@/components/ConvoLogo";

export interface LegalSection {
  id: string;
  title: string;
  body: ReactNode;
}

interface LegalLayoutProps {
  title: string;
  subtitle: string;
  lastUpdated: string;
  sections: LegalSection[];
  activePath: "/privacy" | "/terms";
}

const LegalLayout = ({
  title,
  subtitle,
  lastUpdated,
  sections,
  activePath,
}: LegalLayoutProps) => {
  return (
    <div className="min-h-dvh w-full bg-wa-backdrop text-foreground">
      {/* Top Wavy Brand Header */}
      <div className="relative overflow-hidden pb-14 pt-6 sm:pb-20 sm:pt-8">
        <svg
          aria-hidden="true"
          viewBox="0 0 1440 280"
          preserveAspectRatio="none"
          className="pointer-events-none absolute inset-0 h-full w-full"
          fill="none"
        >
          <defs>
            <linearGradient
              id="legalWaveGrad"
              x1="0"
              y1="0"
              x2="1440"
              y2="260"
              gradientUnits="userSpaceOnUse"
            >
              <stop offset="0%" stopColor="#0ea5a0" />
              <stop offset="50%" stopColor="#00a884" />
              <stop offset="100%" stopColor="#007a63" />
            </linearGradient>
          </defs>
          <path
            d="M0,0 H1440 V248 C1200,288 960,206 720,242 C480,278 240,202 0,238 Z"
            fill="#008f76"
            fillOpacity="0.22"
          />
          <path
            d="M0,0 H1440 V226 C1220,266 980,188 720,224 C460,260 220,186 0,220 Z"
            fill="url(#legalWaveGrad)"
          />
        </svg>

        <div className="relative z-10 mx-auto max-w-5xl px-4 sm:px-6">
          <div className="mb-8 flex items-center justify-between gap-4">
            <Link
              href="/"
              className="inline-flex items-center gap-2 text-white transition hover:opacity-90"
            >
              <ConvoLogo
                size={34}
                variant="inverted"
                showWordmark
                wordmarkClassName="text-base font-bold tracking-tight text-white"
              />
            </Link>

            <div className="flex items-center gap-2">
              <Link
                href="/login"
                className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3.5 py-1.5 text-xs font-semibold text-white backdrop-blur-xs transition hover:bg-white/25"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>Back to Convo</span>
              </Link>
            </div>
          </div>

          <div className="max-w-2xl text-white">
            <div className="mb-3 inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-[11px] font-medium backdrop-blur-xs">
              <ShieldCheck className="h-3.5 w-3.5" />
              <span>Legal &amp; Trust Center</span>
            </div>
            <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
              {title}
            </h1>
            <p className="mt-2.5 text-sm leading-relaxed text-white/90 sm:text-base">
              {subtitle}
            </p>
            <p className="mt-3 inline-flex items-center gap-1.5 text-xs text-white/80">
              <Calendar className="h-3.5 w-3.5" />
              <span>Last updated: {lastUpdated}</span>
            </p>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="mx-auto -mt-8 max-w-5xl px-4 pb-16 sm:px-6">
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[240px_1fr]">
          {/* Sticky Table of Contents */}
          <aside className="hidden lg:block">
            <div className="sticky top-6 rounded-2xl border border-wa-divider bg-card p-4 shadow-sm">
              <p className="mb-2.5 px-2 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                On this page
              </p>
              <nav className="space-y-0.5">
                {sections.map((section, idx) => (
                  <a
                    key={section.id}
                    href={`#${section.id}`}
                    className="flex items-start gap-2 rounded-lg px-2 py-1.5 text-xs text-muted-foreground transition hover:bg-wa-panel hover:text-foreground"
                  >
                    <span className="font-mono text-[10px] text-wa-green">
                      {String(idx + 1).padStart(2, "0")}
                    </span>
                    <span className="leading-snug">{section.title}</span>
                  </a>
                ))}
              </nav>

              <div className="mt-4 border-t border-wa-divider pt-3">
                <p className="mb-1.5 px-2 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  Related
                </p>
                <div className="space-y-0.5 text-xs">
                  <Link
                    href="/privacy"
                    className={`block rounded-lg px-2 py-1.5 transition ${
                      activePath === "/privacy"
                        ? "bg-wa-green/12 font-semibold text-wa-teal dark:text-[#d9fdd3]"
                        : "text-muted-foreground hover:bg-wa-panel hover:text-foreground"
                    }`}
                  >
                    Privacy Policy
                  </Link>
                  <Link
                    href="/terms"
                    className={`block rounded-lg px-2 py-1.5 transition ${
                      activePath === "/terms"
                        ? "bg-wa-green/12 font-semibold text-wa-teal dark:text-[#d9fdd3]"
                        : "text-muted-foreground hover:bg-wa-panel hover:text-foreground"
                    }`}
                  >
                    Terms &amp; Conditions
                  </Link>
                  <Link
                    href="/contact-us"
                    className="block rounded-lg px-2 py-1.5 text-muted-foreground transition hover:bg-wa-panel hover:text-foreground"
                  >
                    Contact Support
                  </Link>
                </div>
              </div>
            </div>
          </aside>

          {/* Document Card */}
          <article className="animate-fade-in divide-y divide-wa-divider rounded-2xl border border-wa-divider bg-card shadow-sm">
            {sections.map((section, idx) => (
              <section
                key={section.id}
                id={section.id}
                className="scroll-mt-6 p-6 sm:p-8"
              >
                <div className="mb-3 flex items-center gap-2.5">
                  <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-wa-green/12 text-[11px] font-bold text-wa-teal dark:text-[#d9fdd3]">
                    {idx + 1}
                  </span>
                  <h2 className="text-lg font-semibold tracking-tight text-foreground">
                    {section.title}
                  </h2>
                </div>
                <div className="space-y-3 text-sm leading-relaxed text-muted-foreground">
                  {section.body}
                </div>
              </section>
            ))}
          </article>
        </div>

        {/* Footer */}
        <footer className="mt-10 flex flex-col items-center justify-between gap-3 border-t border-wa-divider pt-6 text-xs text-muted-foreground sm:flex-row">
          <p>&copy; {new Date().getFullYear()} Convo. All rights reserved.</p>
          <div className="flex flex-wrap items-center gap-4">
            <Link href="/privacy" className="hover:text-foreground hover:underline">
              Privacy Policy
            </Link>
            <Link href="/terms" className="hover:text-foreground hover:underline">
              Terms &amp; Conditions
            </Link>
            <Link href="/contact-us" className="hover:text-foreground hover:underline">
              Contact Support
            </Link>
            <Link href="/login" className="hover:text-foreground hover:underline">
              Sign in
            </Link>
          </div>
        </footer>
      </div>
    </div>
  );
};

export default LegalLayout;
