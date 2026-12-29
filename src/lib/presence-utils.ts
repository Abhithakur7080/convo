export interface PresenceState {
  onlineCount: number;
  onlineUserIds: string[];
  lastSeenMap: Record<string, string>;
}

export interface TypingEntry {
  userId: string;
  userName: string;
  updatedAt: number;
}

export type TypingStateMap = Record<string, TypingEntry[]>;

export function formatLastSeen(iso?: string, isOnline?: boolean): string {
  if (isOnline) return "online";
  if (!iso) return "last seen recently";

  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "last seen recently";

  const now = new Date();
  const diffSec = Math.floor((now.getTime() - date.getTime()) / 1000);
  if (diffSec < 60) return "last seen just now";

  const timeStr = date.toLocaleTimeString(undefined, {
    hour: "numeric",
    minute: "2-digit",
  });

  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const target = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const diffDays = Math.round(
    (today.getTime() - target.getTime()) / (1000 * 60 * 60 * 24)
  );

  if (diffDays === 0) return `last seen today at ${timeStr}`;
  if (diffDays === 1) return `last seen yesterday at ${timeStr}`;

  const dateStr = date.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
  });
  return `last seen ${dateStr} at ${timeStr}`;
}
