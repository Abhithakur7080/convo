"use client";

import { useMemo, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Bell,
  Camera,
  Check,
  CheckCheck,
  ChevronRight,
  ExternalLink,
  HelpCircle,
  KeyRound,
  Loader2,
  Lock,
  LogOut,
  MessageSquare,
  Phone,
  Search,
  Settings,
  ShieldCheck,
  UserX,
  X,
  type LucideIcon,
} from "lucide-react";
import toast from "react-hot-toast";
import { useAuthContext } from "@/config/AuthContext";
import { useTheme } from "@/components/ThemeProvider";
import { useToggleBlockMutation } from "@/hooks/useForum";
import { usePeopleQuery } from "@/hooks/useSocial";
import {
  CHAT_THEMES,
  ILLUSTRATED_WALLPAPERS,
  WALLPAPER_PATTERNS,
  getChatThemeConfig,
  useChatPrefs,
} from "@/hooks/useChatPrefs";
import { apiUploadImage } from "@/lib/api-client";
import { useAppDispatch } from "@/redux/hooks";
import { closeMobileChat } from "@/redux/chatSlice";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";

type SettingsSectionId =
  | "profile"
  | "account"
  | "privacy"
  | "chats"
  | "notifications"
  | "calls"
  | "help";

interface SettingsCategory {
  id: Exclude<SettingsSectionId, "profile">;
  title: string;
  subtitle: string;
  icon: LucideIcon;
}

const CATEGORIES: SettingsCategory[] = [
  {
    id: "account",
    title: "Account",
    subtitle: "Security notifications, account info",
    icon: KeyRound,
  },
  {
    id: "privacy",
    title: "Privacy",
    subtitle: "Last seen, read receipts, blocked contacts",
    icon: Lock,
  },
  {
    id: "chats",
    title: "Chats",
    subtitle: "Theme, wallpaper, bubble colors",
    icon: MessageSquare,
  },
  {
    id: "notifications",
    title: "Notifications",
    subtitle: "Message, call & sound alerts",
    icon: Bell,
  },
  {
    id: "calls",
    title: "Calls & Media",
    subtitle: "Video quality, auto-download, data saver",
    icon: Phone,
  },
  {
    id: "help",
    title: "Help & Feedback",
    subtitle: "Help center, contact us, app info",
    icon: HelpCircle,
  },
];

function SettingToggle({
  label,
  description,
  checked,
  onChange,
}: {
  label: string;
  description: string;
  checked: boolean;
  onChange: (next: boolean) => void;
}) {
  return (
    <div className="flex items-center justify-between gap-4 py-3.5">
      <div className="min-w-0">
        <p className="text-sm font-medium text-foreground">{label}</p>
        <p className="text-xs text-muted-foreground">{description}</p>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={cn(
          "relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors",
          checked ? "bg-wa-green" : "bg-muted-foreground/30"
        )}
      >
        <span
          className={cn(
            "inline-block h-4.5 w-4.5 transform rounded-full bg-white shadow transition-transform",
            checked ? "translate-x-5.5" : "translate-x-1"
          )}
        />
      </button>
    </div>
  );
}

const SettingsView = () => {
  const { user, updateProfile, logout } = useAuthContext();
  const { theme, setTheme } = useTheme();
  const { data: people = [] } = usePeopleQuery();
  const toggleBlockMutation = useToggleBlockMutation();
  const {
    prefs,
    setDefaultTheme,
    setDefaultPattern,
    setDefaultWallpaper,
    updateFlags,
  } = useChatPrefs();
  const dispatch = useAppDispatch();
  const router = useRouter();

  const [activeSection, setActiveSection] = useState<SettingsSectionId | null>(
    null
  );
  const [chatsSubTab, setChatsSubTab] = useState<"menu" | "theme">("menu");
  const [searchQuery, setSearchQuery] = useState("");

  const [nameDraft, setNameDraft] = useState(user?.displayName ?? "");
  const [aboutDraft, setAboutDraft] = useState(user?.about ?? "");
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);

  const initials = (user?.displayName ?? "U").slice(0, 2).toUpperCase();
  const q = searchQuery.trim().toLowerCase();

  const visibleCategories = useMemo(
    () =>
      CATEGORIES.filter(
        (cat) =>
          !q ||
          cat.title.toLowerCase().includes(q) ||
          cat.subtitle.toLowerCase().includes(q)
      ),
    [q]
  );

  const blockedUsers = useMemo(() => {
    const ids = user?.blockedUserIds ?? [];
    return people.filter((p) => ids.includes(p.uid));
  }, [people, user?.blockedUserIds]);

  const isDark = theme === "dark";
  const defaultThemeCfg = getChatThemeConfig(prefs.defaults.theme);
  const defaultPatternClass =
    WALLPAPER_PATTERNS.find((p) => p.id === prefs.defaults.pattern)?.className ??
    "";
  const defaultWallpaperCfg = ILLUSTRATED_WALLPAPERS.find(
    (w) => w.id === prefs.defaults.wallpaper
  );
  const previewCanvas = isDark
    ? defaultThemeCfg.darkCanvas
    : defaultThemeCfg.lightCanvas;
  const previewBubbleOut = isDark
    ? defaultThemeCfg.darkBubbleOut
    : defaultThemeCfg.lightBubbleOut;

  const handleSaveProfile = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (nameDraft.trim().length < 2) {
      toast.error("Display name must be at least 2 characters");
      return;
    }

    setSaving(true);
    try {
      await updateProfile({ displayName: nameDraft, about: aboutDraft });
      toast.success("Profile updated");
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Failed to save profile"
      );
    } finally {
      setSaving(false);
    }
  };

  const handleAvatarUpload = async (file?: File) => {
    if (!file) return;
    setUploading(true);
    try {
      const url = await apiUploadImage(file);
      await updateProfile({ photoURL: url });
      toast.success("Profile photo updated");
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Failed to upload photo"
      );
    } finally {
      setUploading(false);
    }
  };

  const handleLogout = async () => {
    try {
      await logout();
      dispatch(closeMobileChat());
      router.replace("/login");
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Failed to log out"
      );
    }
  };

  const openSection = (id: SettingsSectionId) => {
    setActiveSection(id);
    if (id === "chats") setChatsSubTab("menu");
  };

  const sectionTitle =
    activeSection === "profile"
      ? "Profile"
      : activeSection === "chats" && chatsSubTab === "theme"
        ? "Theme & Wallpaper"
        : CATEGORIES.find((c) => c.id === activeSection)?.title ?? "Settings";

  return (
    <div className="flex h-full w-full overflow-hidden bg-wa-sidebar">
      {/* Left Settings Category List */}
      <aside
        className={cn(
          "h-full w-full shrink-0 flex-col border-r border-wa-divider bg-wa-sidebar sm:flex sm:w-[340px] lg:w-[380px]",
          activeSection ? "hidden" : "flex"
        )}
      >
        <div className="flex h-[60px] shrink-0 items-center px-4">
          <h1 className="text-[21px] font-bold tracking-tight text-foreground">
            Settings
          </h1>
        </div>

        <div className="px-3 pb-3">
          <div className="flex items-center rounded-lg bg-wa-panel px-3 py-1.5">
            <Search className="mr-2.5 h-4 w-4 shrink-0 text-wa-icon" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search settings"
              className="w-full bg-transparent text-sm text-foreground outline-none placeholder:text-muted-foreground"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                aria-label="Clear search"
                className="text-wa-icon hover:text-foreground"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>

        <div className="thin-scrollbar flex flex-1 flex-col overflow-y-auto px-2 pb-4">
          {/* Profile row */}
          <button
            type="button"
            onClick={() => openSection("profile")}
            className={cn(
              "mb-2 flex w-full items-center gap-3.5 rounded-xl px-3 py-3 text-left transition-colors hover:bg-wa-hover",
              activeSection === "profile" && "bg-wa-active"
            )}
          >
            <Avatar className="h-14 w-14 border border-wa-divider">
              <AvatarImage
                src={user?.photoURL || "/user.png"}
                alt={user?.displayName || "Profile"}
              />
              <AvatarFallback className="bg-wa-green/15 text-base font-semibold text-wa-teal">
                {initials}
              </AvatarFallback>
            </Avatar>
            <div className="min-w-0 flex-1">
              <p className="truncate text-[15px] font-semibold text-foreground">
                {user?.displayName}
              </p>
              <p className="truncate text-xs text-muted-foreground">
                {user?.about || "Hey there! I am using Convo."}
              </p>
            </div>
            <ChevronRight className="h-4 w-4 shrink-0 text-wa-icon" />
          </button>

          <div className="mx-2 my-1 border-t border-wa-divider" />

          {/* Sorted Category Rows */}
          <div className="mt-1 space-y-0.5">
            {visibleCategories.map(({ id, title, subtitle, icon: Icon }) => {
              const selected = activeSection === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => openSection(id)}
                  className={cn(
                    "flex w-full items-center gap-3.5 rounded-xl px-3 py-3 text-left transition-colors hover:bg-wa-hover",
                    selected && "bg-wa-active hover:bg-wa-active"
                  )}
                >
                  <span
                    className={cn(
                      "flex h-9 w-9 shrink-0 items-center justify-center rounded-full",
                      selected
                        ? "bg-wa-green/15 text-wa-green"
                        : "bg-wa-panel text-wa-icon"
                    )}
                  >
                    <Icon className="h-[18px] w-[18px]" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[14.5px] font-medium text-foreground">
                      {title}
                    </p>
                    <p className="truncate text-xs text-muted-foreground">
                      {subtitle}
                    </p>
                  </div>
                  <ChevronRight className="h-4 w-4 shrink-0 text-wa-icon" />
                </button>
              );
            })}

            {visibleCategories.length === 0 && (
              <p className="px-4 py-6 text-center text-xs text-muted-foreground">
                No matching settings found.
              </p>
            )}
          </div>

          <div className="mt-auto pt-4">
            <div className="mx-2 mb-2 border-t border-wa-divider" />
            <button
              type="button"
              onClick={() => void handleLogout()}
              className="flex w-full items-center gap-3.5 rounded-xl px-3 py-3 text-left text-destructive transition-colors hover:bg-destructive/10"
            >
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-destructive/10">
                <LogOut className="h-[18px] w-[18px]" />
              </span>
              <span className="text-[14.5px] font-medium">Log out</span>
            </button>
          </div>
        </div>
      </aside>

      {/* Right Focused Nested Panel */}
      <section
        className={cn(
          "h-full min-w-0 flex-1 flex-col bg-wa-panel/40 sm:flex",
          activeSection ? "flex w-full" : "hidden"
        )}
      >
        {!activeSection ? (
          <div className="flex flex-1 animate-fade-in flex-col items-center justify-center p-8 text-center">
            <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-wa-panel text-wa-icon">
              <Settings className="h-8 w-8" />
            </div>
            <h2 className="text-xl font-semibold text-foreground">Settings</h2>
            <p className="mt-1.5 max-w-xs text-sm text-muted-foreground">
              Select a section from the left to manage your profile, privacy,
              themes, and notifications.
            </p>
          </div>
        ) : (
          <>
            <header className="flex h-[60px] shrink-0 items-center gap-3 border-b border-wa-divider bg-wa-panel px-4">
              <button
                type="button"
                onClick={() => {
                  if (activeSection === "chats" && chatsSubTab === "theme") {
                    setChatsSubTab("menu");
                  } else {
                    setActiveSection(null);
                  }
                }}
                aria-label="Back"
                className={cn(
                  "flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-wa-icon hover:bg-wa-active",
                  !(activeSection === "chats" && chatsSubTab === "theme") &&
                    "sm:hidden"
                )}
              >
                <ArrowLeft className="h-5 w-5" />
              </button>
              <h2 className="text-[16px] font-semibold text-foreground">
                {sectionTitle}
              </h2>
            </header>

            <div className="thin-scrollbar flex-1 overflow-y-auto p-5 sm:p-8">
              <div
                key={`${activeSection}-${chatsSubTab}`}
                className="mx-auto max-w-xl animate-slide-in-right"
              >
                {/* PROFILE */}
                {activeSection === "profile" && (
                  <div className="rounded-2xl border border-wa-divider bg-wa-sidebar p-6">
                    <div className="mb-6 flex flex-col items-center text-center">
                      <div className="relative">
                        <Avatar className="h-24 w-24 border-4 border-wa-green/20">
                          <AvatarImage
                            src={user?.photoURL || "/user.png"}
                            alt={user?.displayName || "Profile"}
                          />
                          <AvatarFallback className="bg-wa-green/15 text-2xl font-semibold text-wa-teal">
                            {initials}
                          </AvatarFallback>
                        </Avatar>
                        <label
                          htmlFor="settings-avatar-upload"
                          title="Change photo"
                          className="absolute bottom-0 right-0 flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-wa-green text-white shadow-md transition hover:bg-wa-teal"
                        >
                          {uploading ? (
                            <Loader2 className="h-4 w-4 animate-spin" />
                          ) : (
                            <Camera className="h-4 w-4" />
                          )}
                        </label>
                        <input
                          id="settings-avatar-upload"
                          type="file"
                          accept="image/png,image/jpeg,image/webp,image/gif"
                          className="hidden"
                          onChange={(e) =>
                            void handleAvatarUpload(e.target.files?.[0])
                          }
                        />
                      </div>
                      <p className="mt-3 text-xs text-muted-foreground">
                        {user?.email}
                      </p>
                    </div>

                    <form
                      onSubmit={(e) => void handleSaveProfile(e)}
                      className="space-y-4"
                    >
                      <div className="space-y-1">
                        <label
                          htmlFor="profile-name"
                          className="text-xs font-medium text-muted-foreground"
                        >
                          Display Name
                        </label>
                        <Input
                          id="profile-name"
                          value={nameDraft}
                          maxLength={32}
                          onChange={(e) => setNameDraft(e.target.value)}
                          className="bg-wa-panel/50"
                        />
                      </div>
                      <div className="space-y-1">
                        <label
                          htmlFor="profile-about"
                          className="text-xs font-medium text-muted-foreground"
                        >
                          About
                        </label>
                        <Input
                          id="profile-about"
                          value={aboutDraft}
                          maxLength={120}
                          onChange={(e) => setAboutDraft(e.target.value)}
                          className="bg-wa-panel/50"
                        />
                      </div>
                      <Button
                        type="submit"
                        disabled={saving}
                        className="w-full bg-wa-green text-white hover:bg-wa-teal"
                      >
                        {saving ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <Check className="h-4 w-4" />
                        )}
                        <span>{saving ? "Saving..." : "Save changes"}</span>
                      </Button>
                    </form>
                  </div>
                )}

                {/* ACCOUNT */}
                {activeSection === "account" && (
                  <div className="divide-y divide-wa-divider rounded-2xl border border-wa-divider bg-wa-sidebar px-5">
                    <div className="flex items-center justify-between py-4">
                      <div>
                        <p className="text-sm font-medium text-foreground">
                          Email address
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {user?.email}
                        </p>
                      </div>
                      <Badge variant="outline">Verified</Badge>
                    </div>
                    <div className="flex items-center justify-between py-4">
                      <div className="flex items-center gap-2.5">
                        <ShieldCheck className="h-4 w-4 text-wa-green" />
                        <div>
                          <p className="text-sm font-medium text-foreground">
                            Message security
                          </p>
                          <p className="text-xs text-muted-foreground">
                            Private end-to-end encryption is active
                          </p>
                        </div>
                      </div>
                      <Badge className="bg-wa-green/15 text-wa-teal hover:bg-wa-green/15 dark:text-[#d9fdd3]">
                        Active
                      </Badge>
                    </div>
                    <SettingToggle
                      label="Two-step verification"
                      description="Add an extra layer of account protection"
                      checked={prefs.flags.twoStepEnabled}
                      onChange={(next) => updateFlags({ twoStepEnabled: next })}
                    />
                    <div className="flex items-center justify-between py-4">
                      <div>
                        <p className="text-sm font-medium text-foreground">
                          Account membership
                        </p>
                        <p className="text-xs text-muted-foreground">
                          Registered member access
                        </p>
                      </div>
                      <Badge variant="outline">Members Only</Badge>
                    </div>
                  </div>
                )}

                {/* PRIVACY */}
                {activeSection === "privacy" && (
                  <div className="space-y-4">
                    <div className="divide-y divide-wa-divider rounded-2xl border border-wa-divider bg-wa-sidebar px-5">
                      <div className="flex items-center justify-between gap-4 py-4">
                        <div>
                          <p className="text-sm font-medium text-foreground">
                            Last seen &amp; online
                          </p>
                          <p className="text-xs text-muted-foreground">
                            Who can see when you were last active
                          </p>
                        </div>
                        <Select
                          value={prefs.flags.lastSeenVisibility}
                          onValueChange={(value) =>
                            updateFlags({
                              lastSeenVisibility: value as
                                | "everyone"
                                | "contacts"
                                | "nobody",
                            })
                          }
                        >
                          <SelectTrigger className="w-36 bg-wa-panel/50">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="everyone">Everyone</SelectItem>
                            <SelectItem value="contacts">
                              My contacts
                            </SelectItem>
                            <SelectItem value="nobody">Nobody</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                      <SettingToggle
                        label="Read receipts"
                        description="Show blue checkmarks when you read messages"
                        checked={prefs.flags.readReceipts}
                        onChange={(next) => updateFlags({ readReceipts: next })}
                      />
                      <div className="flex items-center justify-between py-4">
                        <div>
                          <p className="text-sm font-medium text-foreground">
                            Disappearing status
                          </p>
                          <p className="text-xs text-muted-foreground">
                            Status updates expire automatically
                          </p>
                        </div>
                        <Badge variant="outline">24 hours</Badge>
                      </div>
                    </div>

                    <div className="rounded-2xl border border-wa-divider bg-wa-sidebar px-5 py-4">
                      <div className="mb-2 flex items-center gap-2">
                        <UserX className="h-4 w-4 text-wa-icon" />
                        <p className="text-sm font-medium text-foreground">
                          Blocked contacts ({blockedUsers.length})
                        </p>
                      </div>
                      {blockedUsers.length === 0 ? (
                        <p className="text-xs text-muted-foreground">
                          You have not blocked anyone.
                        </p>
                      ) : (
                        <div className="divide-y divide-wa-divider/60">
                          {blockedUsers.map((person) => (
                            <div
                              key={person.uid}
                              className="flex items-center justify-between py-2.5"
                            >
                              <div className="flex items-center gap-2.5">
                                <Avatar className="h-8 w-8 border border-wa-divider">
                                  <AvatarImage
                                    src={person.photoURL || "/user.png"}
                                    alt={person.displayName}
                                  />
                                  <AvatarFallback>
                                    {person.displayName
                                      .slice(0, 2)
                                      .toUpperCase()}
                                  </AvatarFallback>
                                </Avatar>
                                <span className="text-sm text-foreground">
                                  {person.displayName}
                                </span>
                              </div>
                              <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                onClick={() =>
                                  toggleBlockMutation.mutate(person.uid)
                                }
                              >
                                Unblock
                              </Button>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* CHATS (with nested Theme & Wallpaper sub-view) */}
                {activeSection === "chats" &&
                  (chatsSubTab === "menu" ? (
                    <div className="divide-y divide-wa-divider rounded-2xl border border-wa-divider bg-wa-sidebar px-5">
                      <div className="flex items-center justify-between gap-4 py-4">
                        <div>
                          <p className="text-sm font-medium text-foreground">
                            Display mode
                          </p>
                          <p className="text-xs text-muted-foreground">
                            Switch between light and dark appearance
                          </p>
                        </div>
                        <Select
                          value={theme}
                          onValueChange={(value) =>
                            setTheme(value === "dark" ? "dark" : "light")
                          }
                        >
                          <SelectTrigger className="w-32 bg-wa-panel/50">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="light">Light</SelectItem>
                            <SelectItem value="dark">Dark</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>

                      <button
                        type="button"
                        onClick={() => setChatsSubTab("theme")}
                        className="flex w-full items-center justify-between gap-4 py-4 text-left transition hover:opacity-85"
                      >
                        <div>
                          <p className="text-sm font-medium text-foreground">
                            Theme &amp; Wallpaper
                          </p>
                          <p className="text-xs text-muted-foreground">
                            {defaultWallpaperCfg
                              ? defaultWallpaperCfg.label
                              : `${defaultThemeCfg.label} \u2022 ${prefs.defaults.pattern}`}
                          </p>
                        </div>
                        <ChevronRight className="h-4 w-4 text-wa-icon" />
                      </button>
                    </div>
                  ) : (
                    <div className="rounded-2xl border border-wa-divider bg-wa-sidebar p-5">
                      <div className="mb-4 flex items-center justify-between">
                        <p className="text-xs text-muted-foreground">
                          Default look for all chats
                        </p>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => {
                            setDefaultTheme("default");
                            setDefaultPattern("doodles");
                            setDefaultWallpaper("none");
                            toast.success("Reset to default theme");
                          }}
                        >
                          Reset
                        </Button>
                      </div>

                      <div
                        className={cn(
                          "relative mb-5 flex flex-col gap-2 overflow-hidden rounded-xl border border-wa-divider p-4 shadow-inner",
                          !defaultWallpaperCfg && "wa-wallpaper",
                          !defaultWallpaperCfg && defaultPatternClass
                        )}
                        style={{ backgroundColor: previewCanvas }}
                      >
                        {defaultWallpaperCfg && (
                          <>
                            <img
                              src={defaultWallpaperCfg.src}
                              alt={defaultWallpaperCfg.label}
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
                        <div className="relative z-10 max-w-[75%] self-start rounded-lg rounded-tl-none bg-wa-bubble-in px-3 py-2 text-xs text-foreground shadow-sm">
                          <span>Hey! How does this look?</span>
                          <span className="ml-2 text-[9px] text-wa-bubble-meta">
                            12:10 PM
                          </span>
                        </div>
                        <div
                          className="relative z-10 max-w-[75%] self-end rounded-lg rounded-tr-none px-3 py-2 text-xs text-foreground shadow-sm"
                          style={{ backgroundColor: previewBubbleOut }}
                        >
                          <span>Super clean!</span>
                          <span className="ml-2 inline-flex items-center gap-0.5 text-[9px] text-wa-bubble-meta">
                            12:11 PM
                            <CheckCheck className="h-3 w-3 text-wa-tick" />
                          </span>
                        </div>
                      </div>

                      <div className="mb-5">
                        <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                          Illustrated Themes
                        </p>
                        <div className="grid grid-cols-2 gap-2.5">
                          {ILLUSTRATED_WALLPAPERS.map((wp) => {
                            const active = prefs.defaults.wallpaper === wp.id;
                            return (
                              <button
                                key={wp.id}
                                type="button"
                                onClick={() => {
                                  setDefaultWallpaper(wp.id);
                                  setDefaultTheme(wp.recommendedTheme);
                                }}
                                className={cn(
                                  "group relative h-20 overflow-hidden rounded-xl border text-left transition",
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
                                <span className="absolute inset-0 bg-gradient-to-t from-black/65 via-black/15 to-transparent" />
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

                      <div className="mb-5">
                        <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                          Bubble Palette
                        </p>
                        <div className="grid grid-cols-4 gap-2">
                          {CHAT_THEMES.map((item) => {
                            const active = prefs.defaults.theme === item.id;
                            const cBg = isDark
                              ? item.darkCanvas
                              : item.lightCanvas;
                            const cBubble = isDark
                              ? item.darkBubbleOut
                              : item.lightBubbleOut;
                            return (
                              <button
                                key={item.id}
                                type="button"
                                onClick={() => setDefaultTheme(item.id)}
                                className={cn(
                                  "flex flex-col items-center gap-1 rounded-lg border p-2 transition",
                                  active
                                    ? "border-wa-green bg-wa-green/10 ring-1 ring-wa-green/40"
                                    : "border-wa-divider hover:bg-wa-hover"
                                )}
                              >
                                <span
                                  className="relative flex h-8 w-8 overflow-hidden rounded-full border border-black/15 shadow-xs"
                                  style={{
                                    background: `linear-gradient(135deg, ${cBg} 50%, ${cBubble} 50%)`,
                                  }}
                                >
                                  {active && (
                                    <span className="m-auto flex h-4 w-4 items-center justify-center rounded-full bg-wa-green text-white shadow">
                                      <Check className="h-2.5 w-2.5" />
                                    </span>
                                  )}
                                </span>
                                <span className="text-[11px] font-medium text-foreground">
                                  {item.label}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      <div>
                        <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                          Classic Pattern
                        </p>
                        <div className="grid grid-cols-4 gap-2">
                          {WALLPAPER_PATTERNS.map((pat) => {
                            const active =
                              prefs.defaults.wallpaper === "none" &&
                              prefs.defaults.pattern === pat.id;
                            return (
                              <button
                                key={pat.id}
                                type="button"
                                onClick={() => setDefaultPattern(pat.id)}
                                className={cn(
                                  "rounded-lg border py-2 text-xs font-medium transition",
                                  active
                                    ? "border-wa-green bg-wa-green text-white"
                                    : "border-wa-divider bg-wa-panel/40 text-foreground hover:bg-wa-hover"
                                )}
                              >
                                {pat.label}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  ))}

                {/* NOTIFICATIONS */}
                {activeSection === "notifications" && (
                  <div className="divide-y divide-wa-divider rounded-2xl border border-wa-divider bg-wa-sidebar px-5">
                    <SettingToggle
                      label="Message notifications"
                      description="Show alerts for new direct and group messages"
                      checked={prefs.flags.messageAlerts}
                      onChange={(next) => updateFlags({ messageAlerts: next })}
                    />
                    <SettingToggle
                      label="Call alerts"
                      description="Ring and alert on incoming voice and video calls"
                      checked={prefs.flags.callAlerts}
                      onChange={(next) => updateFlags({ callAlerts: next })}
                    />
                    <SettingToggle
                      label="Show message previews"
                      description="Include sender and message preview in alerts"
                      checked={prefs.flags.showPreviews}
                      onChange={(next) => updateFlags({ showPreviews: next })}
                    />
                    <SettingToggle
                      label="Notification sounds"
                      description="Play subtle chime for incoming messages"
                      checked={prefs.flags.soundEnabled}
                      onChange={(next) => updateFlags({ soundEnabled: next })}
                    />
                  </div>
                )}

                {/* CALLS & MEDIA */}
                {activeSection === "calls" && (
                  <div className="divide-y divide-wa-divider rounded-2xl border border-wa-divider bg-wa-sidebar px-5">
                    <SettingToggle
                      label="HD video calls"
                      description="Use higher clarity for direct and group video calls"
                      checked={prefs.flags.hdCalls}
                      onChange={(next) => updateFlags({ hdCalls: next })}
                    />
                    <SettingToggle
                      label="Auto-download photos"
                      description="Automatically load shared photos in chats"
                      checked={prefs.flags.autoDownloadPhotos}
                      onChange={(next) =>
                        updateFlags({ autoDownloadPhotos: next })
                      }
                    />
                    <SettingToggle
                      label="Data saver for calls"
                      description="Reduce bandwidth during voice and video calls"
                      checked={prefs.flags.dataSaver}
                      onChange={(next) => updateFlags({ dataSaver: next })}
                    />
                  </div>
                )}

                {/* HELP & FEEDBACK */}
                {activeSection === "help" && (
                  <div className="divide-y divide-wa-divider rounded-2xl border border-wa-divider bg-wa-sidebar px-5">
                    <Link
                      href="/contact-us"
                      className="flex items-center justify-between py-4 transition hover:opacity-80"
                    >
                      <div>
                        <p className="text-sm font-medium text-foreground">
                          Contact Support
                        </p>
                        <p className="text-xs text-muted-foreground">
                          Questions, bug reports, or feedback
                        </p>
                      </div>
                      <ExternalLink className="h-4 w-4 text-wa-icon" />
                    </Link>
                    <Link
                      href="/about-us"
                      className="flex items-center justify-between py-4 transition hover:opacity-80"
                    >
                      <div>
                        <p className="text-sm font-medium text-foreground">
                          About Convo
                        </p>
                        <p className="text-xs text-muted-foreground">
                          App details and community guidelines
                        </p>
                      </div>
                      <ExternalLink className="h-4 w-4 text-wa-icon" />
                    </Link>
                    <Link
                      href="/privacy"
                      className="flex items-center justify-between py-4 transition hover:opacity-80"
                    >
                      <div>
                        <p className="text-sm font-medium text-foreground">
                          Privacy Policy
                        </p>
                        <p className="text-xs text-muted-foreground">
                          How your information and messages are protected
                        </p>
                      </div>
                      <ExternalLink className="h-4 w-4 text-wa-icon" />
                    </Link>
                    <Link
                      href="/terms"
                      className="flex items-center justify-between py-4 transition hover:opacity-80"
                    >
                      <div>
                        <p className="text-sm font-medium text-foreground">
                          Terms &amp; Conditions
                        </p>
                        <p className="text-xs text-muted-foreground">
                          Usage rules and community safety terms
                        </p>
                      </div>
                      <ExternalLink className="h-4 w-4 text-wa-icon" />
                    </Link>
                    <div className="flex items-center justify-between py-4">
                      <span className="text-sm text-foreground">Version</span>
                      <Badge variant="outline">1.0.0</Badge>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </>
        )}
      </section>
    </div>
  );
};

export default SettingsView;
