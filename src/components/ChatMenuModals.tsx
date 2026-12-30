"use client";

import { useState, type FormEvent } from "react";
import {
  Ban,
  CalendarClock,
  Check,
  CheckCheck,
  Eraser,
  Flag,
  Loader2,
  Palette,
  Phone,
  Timer,
  Video,
  X,
} from "lucide-react";
import {
  CHAT_THEMES,
  ILLUSTRATED_WALLPAPERS,
  WALLPAPER_PATTERNS,
  getChatThemeConfig,
  type ChatThemeId,
  type IllustratedWallpaperId,
  type WallpaperPatternId,
} from "@/hooks/useChatPrefs";
import { useTheme } from "@/components/ThemeProvider";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";

const DISAPPEARING_OPTIONS = [
  { seconds: 0, label: "Off", desc: "Messages stay until cleared" },
  { seconds: 86400, label: "24 hours", desc: "Auto-hide messages after 1 day" },
  { seconds: 604800, label: "7 days", desc: "Auto-hide messages after 1 week" },
  { seconds: 7776000, label: "90 days", desc: "Auto-hide messages after 3 months" },
];

const REPORT_REASONS = [
  "Spam or unwanted messages",
  "Harassment or bullying",
  "Inappropriate content",
  "Scam or impersonation",
  "Other",
];

function ModalShell({
  title,
  icon,
  onClose,
  children,
}: {
  title: string;
  icon: React.ReactNode;
  onClose: () => void;
  children: React.ReactNode;
}) {
  return (
    <div
      role="dialog"
      aria-modal="true"
      onClick={onClose}
      className="fixed inset-0 z-50 flex animate-fade-in items-end justify-center bg-black/55 p-0 backdrop-blur-[1px] sm:items-center sm:p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="max-h-[88dvh] w-full max-w-sm animate-slide-up overflow-y-auto rounded-t-3xl border border-wa-divider bg-card px-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] pt-3 shadow-2xl sm:animate-scale-up-center sm:rounded-xl sm:p-5"
      >
        <div
          aria-hidden="true"
          className="mx-auto mb-3 h-1 w-10 rounded-full bg-wa-divider sm:hidden"
        />
        <div className="mb-4 flex items-center justify-between">
          <div className="flex items-center gap-2 text-base font-semibold text-foreground">
            {icon}
            <h2>{title}</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="text-wa-icon hover:text-foreground"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function DisappearingModal({
  open,
  currentSeconds,
  isPending,
  onSelect,
  onClose,
}: {
  open: boolean;
  currentSeconds: number;
  isPending: boolean;
  onSelect: (seconds: number) => void;
  onClose: () => void;
}) {
  if (!open) return null;
  return (
    <ModalShell
      title="Disappearing messages"
      icon={<Timer className="h-4 w-4 text-wa-green" />}
      onClose={onClose}
    >
      <p className="mb-3 text-xs text-muted-foreground">
        Choose how long messages remain visible in this chat.
      </p>
      <div className="space-y-1.5">
        {DISAPPEARING_OPTIONS.map((opt) => {
          const active = currentSeconds === opt.seconds;
          return (
            <button
              key={opt.seconds}
              type="button"
              disabled={isPending}
              onClick={() => {
                onSelect(opt.seconds);
                onClose();
              }}
              className={cn(
                "flex w-full items-center justify-between rounded-lg border px-3 py-2.5 text-left transition",
                active
                  ? "border-wa-green bg-wa-green/10"
                  : "border-wa-divider hover:bg-wa-hover"
              )}
            >
              <div>
                <p className="text-sm font-medium text-foreground">
                  {opt.label}
                </p>
                <p className="text-xs text-muted-foreground">{opt.desc}</p>
              </div>
              {active && <Check className="h-4 w-4 text-wa-green" />}
            </button>
          );
        })}
      </div>
    </ModalShell>
  );
}

export function ChatThemeModal({
  open,
  currentTheme,
  currentPattern,
  currentWallpaper,
  onSelectTheme,
  onSelectPattern,
  onSelectWallpaper,
  onClose,
}: {
  open: boolean;
  currentTheme: ChatThemeId;
  currentPattern: WallpaperPatternId;
  currentWallpaper: IllustratedWallpaperId;
  onSelectTheme: (themeId: ChatThemeId) => void;
  onSelectPattern: (patternId: WallpaperPatternId) => void;
  onSelectWallpaper: (wallpaperId: IllustratedWallpaperId) => void;
  onClose: () => void;
}) {
  const { theme: appTheme } = useTheme();
  if (!open) return null;

  const isDark = appTheme === "dark";
  const cfg = getChatThemeConfig(currentTheme);
  const patternClass =
    WALLPAPER_PATTERNS.find((p) => p.id === currentPattern)?.className ?? "";
  const wallpaperCfg = ILLUSTRATED_WALLPAPERS.find(
    (w) => w.id === currentWallpaper
  );
  const canvasColor = isDark ? cfg.darkCanvas : cfg.lightCanvas;
  const bubbleOutColor = isDark ? cfg.darkBubbleOut : cfg.lightBubbleOut;

  return (
    <ModalShell
      title="Chat theme"
      icon={<Palette className="h-4 w-4 text-wa-green" />}
      onClose={onClose}
    >
      {/* Live Mini Chat Preview */}
      <div
        className={cn(
          "relative mb-4 flex flex-col gap-2 overflow-hidden rounded-xl border border-wa-divider p-3 shadow-inner transition-colors",
          !wallpaperCfg && "wa-wallpaper",
          !wallpaperCfg && patternClass
        )}
        style={{ backgroundColor: canvasColor }}
      >
        {wallpaperCfg && (
          <>
            <img
              src={wallpaperCfg.src}
              alt={wallpaperCfg.label}
              className="pointer-events-none absolute inset-0 h-full w-full object-cover"
            />
            <span
              className={cn(
                "pointer-events-none absolute inset-0",
                isDark ? "bg-[#0b141a]/40" : "bg-white/20"
              )}
            />
          </>
        )}
        <div className="relative z-10 max-w-[78%] self-start rounded-lg rounded-tl-none bg-wa-bubble-in px-2.5 py-1.5 text-xs text-foreground shadow-sm">
          <span>Hey! Love this wallpaper!</span>
          <span className="ml-2 text-[9px] text-wa-bubble-meta">12:04 PM</span>
        </div>
        <div
          className="relative z-10 max-w-[78%] self-end rounded-lg rounded-tr-none px-2.5 py-1.5 text-xs text-foreground shadow-sm transition-colors"
          style={{ backgroundColor: bubbleOutColor }}
        >
          <span>Looks amazing!</span>
          <span className="ml-2 inline-flex items-center gap-0.5 text-[9px] text-wa-bubble-meta">
            12:05 PM
            <CheckCheck className="h-3 w-3 text-wa-tick" />
          </span>
        </div>
      </div>

      {/* Illustrated Wallpaper Scenes */}
      <div className="mb-3.5">
        <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
          Illustrated Themes
        </p>
        <div className="grid grid-cols-2 gap-2">
          {ILLUSTRATED_WALLPAPERS.map((wp) => {
            const active = currentWallpaper === wp.id;
            return (
              <button
                key={wp.id}
                type="button"
                onClick={() => {
                  onSelectWallpaper(wp.id);
                  onSelectTheme(wp.recommendedTheme);
                }}
                className={cn(
                  "group relative h-16 overflow-hidden rounded-xl border text-left transition",
                  active
                    ? "border-wa-green ring-2 ring-wa-green/45"
                    : "border-wa-divider hover:border-wa-green/60"
                )}
              >
                <img
                  src={wp.src}
                  alt={wp.label}
                  className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                />
                <span className="absolute inset-0 bg-gradient-to-t from-black/60 via-black/15 to-transparent" />
                <span className="absolute bottom-1.5 left-2 text-[11px] font-semibold text-white drop-shadow">
                  {wp.label}
                </span>
                {active && (
                  <span className="absolute right-1.5 top-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-wa-green text-white shadow">
                    <Check className="h-3 w-3" />
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Dual-Tone Color Palette */}
      <div className="mb-3.5">
        <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
          Bubble Palette
        </p>
        <div className="grid grid-cols-4 gap-1.5">
          {CHAT_THEMES.map((item) => {
            const active = currentTheme === item.id;
            const cBg = isDark ? item.darkCanvas : item.lightCanvas;
            const cBubble = isDark ? item.darkBubbleOut : item.lightBubbleOut;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTheme(item.id)}
                className={cn(
                  "flex flex-col items-center gap-1 rounded-lg border p-1.5 transition",
                  active
                    ? "border-wa-green bg-wa-green/10 ring-1 ring-wa-green/40"
                    : "border-wa-divider hover:bg-wa-hover"
                )}
              >
                <span
                  className="relative flex h-7 w-7 overflow-hidden rounded-full border border-black/15 shadow-xs"
                  style={{
                    background: `linear-gradient(135deg, ${cBg} 50%, ${cBubble} 50%)`,
                  }}
                >
                  {active && (
                    <span className="m-auto flex h-3.5 w-3.5 items-center justify-center rounded-full bg-wa-green text-white shadow">
                      <Check className="h-2.5 w-2.5" />
                    </span>
                  )}
                </span>
                <span className="text-[10.5px] font-medium text-foreground">
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Separate Wallpaper Pattern Picker */}
      <div className="mb-3.5">
        <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
          Classic Pattern
        </p>
        <div className="grid grid-cols-4 gap-1.5">
          {WALLPAPER_PATTERNS.map((pat) => {
            const active = currentWallpaper === "none" && currentPattern === pat.id;
            return (
              <button
                key={pat.id}
                type="button"
                onClick={() => onSelectPattern(pat.id)}
                className={cn(
                  "rounded-lg border py-1.5 text-xs font-medium transition",
                  active
                    ? "border-wa-green bg-wa-green text-white"
                    : "border-wa-divider bg-wa-sidebar text-foreground hover:bg-wa-hover"
                )}
              >
                {pat.label}
              </button>
            );
          })}
        </div>
      </div>

      <div className="flex items-center justify-between pt-1">
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={() => {
            onSelectTheme("default");
            onSelectPattern("doodles");
            onSelectWallpaper("none");
          }}
        >
          Reset default
        </Button>
        <Button
          type="button"
          size="sm"
          onClick={onClose}
          className="bg-wa-green text-white hover:bg-wa-teal"
        >
          Done
        </Button>
      </div>
    </ModalShell>
  );
}

export function ScheduleCallModal({
  open,
  defaultTitle,
  onSchedule,
  onClose,
}: {
  open: boolean;
  defaultTitle: string;
  onSchedule: (payload: {
    title: string;
    dateTime: string;
    mode: "audio" | "video";
  }) => void;
  onClose: () => void;
}) {
  const [title, setTitle] = useState(defaultTitle);
  const [dateTime, setDateTime] = useState(() => {
    const d = new Date(Date.now() + 60 * 60 * 1000);
    const pad = (n: number) => String(n).padStart(2, "0");
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
  });
  const [mode, setMode] = useState<"audio" | "video">("video");

  if (!open) return null;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!dateTime) return;
    onSchedule({
      title: title.trim() || defaultTitle,
      dateTime,
      mode,
    });
    onClose();
  };

  return (
    <ModalShell
      title="Schedule call"
      icon={<CalendarClock className="h-4 w-4 text-wa-green" />}
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} className="space-y-3">
        <div>
          <label className="mb-1 block text-xs font-medium text-muted-foreground">
            Title
          </label>
          <Input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Call title"
            maxLength={60}
          />
        </div>
        <div>
          <label className="mb-1 block text-xs font-medium text-muted-foreground">
            Date &amp; time
          </label>
          <Input
            type="datetime-local"
            value={dateTime}
            onChange={(e) => setDateTime(e.target.value)}
            required
          />
        </div>
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => setMode("audio")}
            className={cn(
              "flex items-center justify-center gap-1.5 rounded-lg border py-2 text-xs font-medium transition",
              mode === "audio"
                ? "border-wa-green bg-wa-green/12 text-foreground"
                : "border-wa-divider text-muted-foreground hover:bg-wa-hover"
            )}
          >
            <Phone className="h-3.5 w-3.5" />
            <span>Voice call</span>
          </button>
          <button
            type="button"
            onClick={() => setMode("video")}
            className={cn(
              "flex items-center justify-center gap-1.5 rounded-lg border py-2 text-xs font-medium transition",
              mode === "video"
                ? "border-wa-green bg-wa-green/12 text-foreground"
                : "border-wa-divider text-muted-foreground hover:bg-wa-hover"
            )}
          >
            <Video className="h-3.5 w-3.5" />
            <span>Video call</span>
          </button>
        </div>
        <div className="flex justify-end gap-2 pt-1">
          <Button type="button" variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button
            type="submit"
            className="bg-wa-green text-white hover:bg-wa-teal"
          >
            Send invite
          </Button>
        </div>
      </form>
    </ModalShell>
  );
}

export function ReportModal({
  open,
  targetName,
  isPending,
  onSubmit,
  onClose,
}: {
  open: boolean;
  targetName: string;
  isPending: boolean;
  onSubmit: (reason: string, details: string) => void;
  onClose: () => void;
}) {
  const [reason, setReason] = useState(REPORT_REASONS[0]!);
  const [details, setDetails] = useState("");

  if (!open) return null;

  return (
    <ModalShell
      title={`Report ${targetName}`}
      icon={<Flag className="h-4 w-4 text-destructive" />}
      onClose={onClose}
    >
      <div className="space-y-3">
        <div className="space-y-1">
          {REPORT_REASONS.map((item) => (
            <button
              key={item}
              type="button"
              onClick={() => setReason(item)}
              className={cn(
                "flex w-full items-center justify-between rounded-lg border px-3 py-2 text-left text-xs transition",
                reason === item
                  ? "border-destructive bg-destructive/10 text-foreground"
                  : "border-wa-divider text-muted-foreground hover:bg-wa-hover"
              )}
            >
              <span>{item}</span>
              {reason === item && (
                <Check className="h-3.5 w-3.5 text-destructive" />
              )}
            </button>
          ))}
        </div>
        <Textarea
          value={details}
          onChange={(e) => setDetails(e.target.value)}
          placeholder="Optional details..."
          rows={2}
          maxLength={400}
        />
        <div className="flex justify-end gap-2">
          <Button type="button" variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button
            type="button"
            variant="destructive"
            disabled={isPending}
            onClick={() => {
              onSubmit(reason, details);
              setDetails("");
              onClose();
            }}
          >
            {isPending && <Loader2 className="h-4 w-4 animate-spin" />}
            <span>Submit report</span>
          </Button>
        </div>
      </div>
    </ModalShell>
  );
}

export function ConfirmActionModal({
  open,
  title,
  description,
  confirmLabel,
  destructive = true,
  isPending = false,
  onConfirm,
  onClose,
}: {
  open: boolean;
  title: string;
  description: string;
  confirmLabel: string;
  destructive?: boolean;
  isPending?: boolean;
  onConfirm: () => void;
  onClose: () => void;
}) {
  if (!open) return null;
  return (
    <ModalShell
      title={title}
      icon={
        destructive ? (
          <Eraser className="h-4 w-4 text-destructive" />
        ) : (
          <Ban className="h-4 w-4 text-wa-icon" />
        )
      }
      onClose={onClose}
    >
      <p className="mb-4 text-sm text-muted-foreground">{description}</p>
      <div className="flex justify-end gap-2">
        <Button type="button" variant="ghost" onClick={onClose}>
          Cancel
        </Button>
        <Button
          type="button"
          variant={destructive ? "destructive" : "default"}
          disabled={isPending}
          onClick={() => {
            onConfirm();
            onClose();
          }}
        >
          {isPending && <Loader2 className="h-4 w-4 animate-spin" />}
          <span>{confirmLabel}</span>
        </Button>
      </div>
    </ModalShell>
  );
}
