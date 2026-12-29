export const queryKeys = {
  channels: ["forum", "channels"] as const,
  channelMessages: (channelId?: string | null) =>
    ["forum", "channels", channelId ?? "none", "messages"] as const,
  presence: ["forum", "presence"] as const,
  typing: ["forum", "typing"] as const,
  activeCalls: ["forum", "activeCalls"] as const,
  callHistory: ["forum", "callHistory"] as const,
  broadcastChannels: ["forum", "broadcastChannels"] as const,
  people: ["forum", "people"] as const,
  statuses: ["forum", "statuses"] as const,
  reels: ["forum", "reels"] as const,
};
