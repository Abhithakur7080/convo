"use client";

import { useSyncExternalStore } from "react";

export type ChatThemeId =
  | "default"
  | "emerald"
  | "ocean"
  | "lavender"
  | "sunset"
  | "rose"
  | "amber"
  | "midnight";

export type WallpaperPatternId = "doodles" | "dots" | "grid" | "solid";

export type IllustratedWallpaperId =
  | "none"
  | "emerald-forest"
  | "ocean-sunset"
  | "lavender-cosmos"
  | "golden-desert";

export interface IllustratedWallpaperConfig {
  id: IllustratedWallpaperId;
  label: string;
  src: string;
  recommendedTheme: ChatThemeId;
}

export const ILLUSTRATED_WALLPAPERS: IllustratedWallpaperConfig[] = [
  {
    id: "emerald-forest",
    label: "Emerald Forest",
    src: "/wallpapers/emerald-forest.jpg",
    recommendedTheme: "emerald",
  },
  {
    id: "ocean-sunset",
    label: "Ocean Sunset",
    src: "/wallpapers/ocean-sunset.jpg",
    recommendedTheme: "ocean",
  },
  {
    id: "lavender-cosmos",
    label: "Twilight Sky",
    src: "/wallpapers/lavender-cosmos.jpg",
    recommendedTheme: "lavender",
  },
  {
    id: "golden-desert",
    label: "Golden Dunes",
    src: "/wallpapers/golden-desert.jpg",
    recommendedTheme: "sunset",
  },
];

export type ChatListTag = "Friends" | "Work" | "Family" | "";

export interface ChatThemeConfig {
  id: ChatThemeId;
  label: string;
  swatch: string;
  lightCanvas: string;
  darkCanvas: string;
  lightBubbleOut: string;
  darkBubbleOut: string;
}

export const WALLPAPER_PATTERNS: {
  id: WallpaperPatternId;
  label: string;
  className: string;
}[] = [
  { id: "doodles", label: "Doodles", className: "" },
  { id: "dots", label: "Dots", className: "wa-pattern-dots" },
  { id: "grid", label: "Grid", className: "wa-pattern-grid" },
  { id: "solid", label: "Solid", className: "wa-pattern-solid" },
];

export const CHAT_THEMES: ChatThemeConfig[] = [
  {
    id: "default",
    label: "Classic",
    swatch: "#00a884",
    lightCanvas: "#efeae2",
    darkCanvas: "#0b141a",
    lightBubbleOut: "#d9fdd3",
    darkBubbleOut: "#005c4b",
  },
  {
    id: "emerald",
    label: "Forest",
    swatch: "#059669",
    lightCanvas: "#dff4ee",
    darkCanvas: "#0b221a",
    lightBubbleOut: "#bbf7d0",
    darkBubbleOut: "#065f46",
  },
  {
    id: "ocean",
    label: "Ocean",
    swatch: "#0284c7",
    lightCanvas: "#e0f0fb",
    darkCanvas: "#0b1d2c",
    lightBubbleOut: "#cde9fd",
    darkBubbleOut: "#075985",
  },
  {
    id: "lavender",
    label: "Lavender",
    swatch: "#7c3aed",
    lightCanvas: "#efe9fb",
    darkCanvas: "#191329",
    lightBubbleOut: "#e2d5fc",
    darkBubbleOut: "#5b21b6",
  },
  {
    id: "rose",
    label: "Rose",
    swatch: "#e11d48",
    lightCanvas: "#fce7ef",
    darkCanvas: "#261019",
    lightBubbleOut: "#ffd6e5",
    darkBubbleOut: "#9f1239",
  },
  {
    id: "sunset",
    label: "Sunset",
    swatch: "#ea580c",
    lightCanvas: "#fceee4",
    darkCanvas: "#261710",
    lightBubbleOut: "#ffe0c7",
    darkBubbleOut: "#9a3412",
  },
  {
    id: "amber",
    label: "Sand",
    swatch: "#ca8a04",
    lightCanvas: "#f8f3dc",
    darkCanvas: "#211d0f",
    lightBubbleOut: "#fef08a",
    darkBubbleOut: "#854d0e",
  },
  {
    id: "midnight",
    label: "Slate",
    swatch: "#475569",
    lightCanvas: "#e5e9ef",
    darkCanvas: "#0f172a",
    lightBubbleOut: "#d3dce8",
    darkBubbleOut: "#334155",
  },
];

export interface AppSettingsFlags {
  readReceipts: boolean;
  lastSeenVisibility: "everyone" | "contacts" | "nobody";
  messageAlerts: boolean;
  callAlerts: boolean;
  showPreviews: boolean;
  soundEnabled: boolean;
  autoDownloadPhotos: boolean;
  hdCalls: boolean;
  dataSaver: boolean;
  twoStepEnabled: boolean;
}

const DEFAULT_SETTINGS_FLAGS: AppSettingsFlags = {
  readReceipts: true,
  lastSeenVisibility: "everyone",
  messageAlerts: true,
  callAlerts: true,
  showPreviews: true,
  soundEnabled: true,
  autoDownloadPhotos: true,
  hdCalls: true,
  dataSaver: false,
  twoStepEnabled: false,
};

export interface StarredMessageEntry {
  id: string;
  channelId: string;
  channelName: string;
  senderName: string;
  text: string;
  time: string;
  starredAt: string;
}

interface ChatPrefsStore {
  mutedUntil: Record<string, number>;
  favourites: string[];
  lists: Record<string, ChatListTag>;
  themes: Record<string, ChatThemeId>;
  patterns: Record<string, WallpaperPatternId>;
  wallpapers: Record<string, IllustratedWallpaperId>;
  starred: StarredMessageEntry[];
  unreadIds: string[];
  defaults: {
    theme: ChatThemeId;
    pattern: WallpaperPatternId;
    wallpaper: IllustratedWallpaperId;
  };
  flags: AppSettingsFlags;
}

const DEFAULT_APPEARANCE = {
  theme: "default" as ChatThemeId,
  pattern: "doodles" as WallpaperPatternId,
  wallpaper: "none" as IllustratedWallpaperId,
};

const STORAGE_KEY = "convo:chat-prefs:v1";
const EMPTY_PREFS: ChatPrefsStore = {
  mutedUntil: {},
  favourites: [],
  lists: {},
  themes: {},
  patterns: {},
  wallpapers: {},
  starred: [],
  unreadIds: [],
  defaults: DEFAULT_APPEARANCE,
  flags: DEFAULT_SETTINGS_FLAGS,
};

const listeners = new Set<() => void>();
let cachedRaw: string | null = null;
let cachedParsed: ChatPrefsStore = EMPTY_PREFS;

function readPrefs(): ChatPrefsStore {
  if (typeof window === "undefined") return EMPTY_PREFS;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw === cachedRaw) return cachedParsed;
    cachedRaw = raw;
    if (!raw) {
      cachedParsed = EMPTY_PREFS;
      return cachedParsed;
    }
    const parsed = JSON.parse(raw) as Partial<ChatPrefsStore>;
    cachedParsed = {
      mutedUntil: parsed.mutedUntil ?? {},
      favourites: Array.isArray(parsed.favourites) ? parsed.favourites : [],
      lists: parsed.lists ?? {},
      themes: parsed.themes ?? {},
      patterns: parsed.patterns ?? {},
      wallpapers: parsed.wallpapers ?? {},
      starred: Array.isArray(parsed.starred) ? parsed.starred : [],
      unreadIds: Array.isArray(parsed.unreadIds) ? parsed.unreadIds : [],
      defaults: {
        theme: parsed.defaults?.theme ?? "default",
        pattern: parsed.defaults?.pattern ?? "doodles",
        wallpaper: parsed.defaults?.wallpaper ?? "none",
      },
      flags: {
        ...DEFAULT_SETTINGS_FLAGS,
        ...(parsed.flags ?? {}),
      },
    };
    return cachedParsed;
  } catch {
    return EMPTY_PREFS;
  }
}

function writePrefs(next: ChatPrefsStore) {
  if (typeof window === "undefined") return;
  try {
    const raw = JSON.stringify(next);
    window.localStorage.setItem(STORAGE_KEY, raw);
    cachedRaw = raw;
    cachedParsed = next;
  } catch {
    // Ignore storage quota errors.
  }
  for (const listener of listeners) listener();
}

function subscribe(callback: () => void): () => void {
  listeners.add(callback);
  const onStorage = (e: StorageEvent) => {
    if (e.key === STORAGE_KEY) callback();
  };
  if (typeof window !== "undefined") {
    window.addEventListener("storage", onStorage);
  }
  return () => {
    listeners.delete(callback);
    if (typeof window !== "undefined") {
      window.removeEventListener("storage", onStorage);
    }
  };
}

export function isChatMuted(
  mutedUntil: Record<string, number>,
  channelId: string
): boolean {
  const val = mutedUntil[channelId];
  if (!val) return false;
  if (val === -1) return true;
  return val > Date.now();
}

export function getChatThemeConfig(themeId?: ChatThemeId): ChatThemeConfig {
  return (
    CHAT_THEMES.find((t) => t.id === themeId) ?? CHAT_THEMES[0]!
  );
}

export function useChatPrefs() {
  const prefs = useSyncExternalStore(subscribe, readPrefs, () => EMPTY_PREFS);

  const setMute = (channelId: string, durationMs: number | "always" | 0) => {
    const current = readPrefs();
    const mutedUntil = { ...current.mutedUntil };
    if (durationMs === 0) {
      delete mutedUntil[channelId];
    } else if (durationMs === "always") {
      mutedUntil[channelId] = -1;
    } else {
      mutedUntil[channelId] = Date.now() + durationMs;
    }
    writePrefs({ ...current, mutedUntil });
  };

  const toggleFavourite = (channelId: string): boolean => {
    const current = readPrefs();
    const exists = current.favourites.includes(channelId);
    const favourites = exists
      ? current.favourites.filter((id) => id !== channelId)
      : [...current.favourites, channelId];
    writePrefs({ ...current, favourites });
    return !exists;
  };

  const setChatList = (channelId: string, tag: ChatListTag) => {
    const current = readPrefs();
    const lists = { ...current.lists };
    if (!tag) {
      delete lists[channelId];
    } else {
      lists[channelId] = tag;
    }
    writePrefs({ ...current, lists });
  };

  const setChatTheme = (channelId: string, themeId: ChatThemeId) => {
    const current = readPrefs();
    const themes = { ...current.themes };
    if (themeId === "default") {
      delete themes[channelId];
    } else {
      themes[channelId] = themeId;
    }
    writePrefs({ ...current, themes });
  };

  const setChatPattern = (channelId: string, patternId: WallpaperPatternId) => {
    const current = readPrefs();
    const patterns = { ...current.patterns };
    const wallpapers = { ...current.wallpapers };
    if (patternId === "doodles") {
      delete patterns[channelId];
    } else {
      patterns[channelId] = patternId;
    }
    // Switching back to a geometric/doodle pattern clears the photo scene.
    delete wallpapers[channelId];
    writePrefs({ ...current, patterns, wallpapers });
  };

  const setChatWallpaper = (
    channelId: string,
    wallpaperId: IllustratedWallpaperId
  ) => {
    const current = readPrefs();
    const wallpapers = { ...current.wallpapers };
    if (wallpaperId === "none") {
      delete wallpapers[channelId];
    } else {
      wallpapers[channelId] = wallpaperId;
    }
    writePrefs({ ...current, wallpapers });
  };

  const setDefaultTheme = (themeId: ChatThemeId) => {
    const current = readPrefs();
    writePrefs({
      ...current,
      defaults: { ...current.defaults, theme: themeId },
    });
  };

  const setDefaultPattern = (patternId: WallpaperPatternId) => {
    const current = readPrefs();
    writePrefs({
      ...current,
      defaults: {
        ...current.defaults,
        pattern: patternId,
        wallpaper: "none",
      },
    });
  };

  const setDefaultWallpaper = (wallpaperId: IllustratedWallpaperId) => {
    const current = readPrefs();
    writePrefs({
      ...current,
      defaults: { ...current.defaults, wallpaper: wallpaperId },
    });
  };

  const updateFlags = (patch: Partial<AppSettingsFlags>) => {
    const current = readPrefs();
    writePrefs({
      ...current,
      flags: { ...current.flags, ...patch },
    });
  };

  const setFavouritesBulk = (channelIds: string[], add: boolean) => {
    const current = readPrefs();
    const set = new Set(current.favourites);
    for (const id of channelIds) {
      if (add) set.add(id);
      else set.delete(id);
    }
    writePrefs({ ...current, favourites: Array.from(set) });
  };

  const toggleStarMessage = (entry: Omit<StarredMessageEntry, "starredAt">): boolean => {
    const current = readPrefs();
    const exists = current.starred.some((s) => s.id === entry.id);
    const starred = exists
      ? current.starred.filter((s) => s.id !== entry.id)
      : [{ ...entry, starredAt: new Date().toISOString() }, ...current.starred];
    writePrefs({ ...current, starred });
    return !exists;
  };

  const toggleUnread = (channelId: string): boolean => {
    const current = readPrefs();
    const exists = current.unreadIds.includes(channelId);
    const unreadIds = exists
      ? current.unreadIds.filter((id) => id !== channelId)
      : [...current.unreadIds, channelId];
    writePrefs({ ...current, unreadIds });
    return !exists;
  };

  const markRead = (channelId: string) => {
    const current = readPrefs();
    if (!current.unreadIds.includes(channelId)) return;
    writePrefs({
      ...current,
      unreadIds: current.unreadIds.filter((id) => id !== channelId),
    });
  };

  const markAllRead = () => {
    const current = readPrefs();
    if (current.unreadIds.length === 0) return;
    writePrefs({ ...current, unreadIds: [] });
  };

  return {
    prefs,
    setMute,
    toggleFavourite,
    setFavouritesBulk,
    setChatList,
    setChatTheme,
    setChatPattern,
    setChatWallpaper,
    setDefaultTheme,
    setDefaultPattern,
    setDefaultWallpaper,
    updateFlags,
    toggleStarMessage,
    toggleUnread,
    markRead,
    markAllRead,
  };
}
