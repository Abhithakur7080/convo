"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Loader2,
  Lock,
  MessageSquareText,
  Search,
  Users,
  X,
} from "lucide-react";
import { useAuthContext } from "@/config/AuthContext";
import { usePresenceQuery } from "@/hooks/usePresence";
import { usePeopleQuery, useStartDirectChatMutation } from "@/hooks/useSocial";
import { formatLastSeen } from "@/lib/presence-utils";
import { cn } from "@/lib/utils";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

const PeopleView = () => {
  const { user } = useAuthContext();
  const { data: people = [], isLoading } = usePeopleQuery();
  const { data: presence } = usePresenceQuery();
  const startDmMutation = useStartDirectChatMutation();
  const router = useRouter();
  const [query, setQuery] = useState("");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return people;
    return people.filter(
      (p) =>
        p.displayName.toLowerCase().includes(q) ||
        p.email.toLowerCase().includes(q)
    );
  }, [people, query]);

  const handleMessage = async (userId: string) => {
    try {
      await startDmMutation.mutateAsync(userId);
      router.push("/");
    } catch {
      // Toast shown by hook.
    }
  };

  return (
    <div className="flex h-full w-full flex-col bg-wa-panel/40">
      <header className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-wa-divider bg-wa-sidebar px-5 py-4">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-full bg-wa-green/15 text-wa-green">
            <Users className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-foreground">People</h1>
            <p className="text-xs text-muted-foreground">
              {people.length} registered members — start a direct encrypted chat
            </p>
          </div>
        </div>

        <div className="relative flex w-full items-center rounded-lg bg-wa-panel px-3 py-1.5 sm:w-72">
          <Search className="mr-2.5 h-4 w-4 shrink-0 text-wa-icon" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search people..."
            className="w-full bg-transparent text-sm text-foreground outline-none placeholder:text-muted-foreground"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery("")}
              aria-label="Clear search"
              className="ml-2 text-wa-icon hover:text-foreground"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
      </header>

      <div className="thin-scrollbar flex-1 overflow-y-auto p-5">
        {isLoading ? (
          <div className="flex h-48 items-center justify-center">
            <span className="loader" />
          </div>
        ) : (
          <div className="mx-auto grid max-w-5xl grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {filtered.map((person) => {
              const isMe = person.uid === user?.uid;
              const isOnline =
                isMe || presence.onlineUserIds.includes(person.uid);
              const lastSeenIso =
                presence.lastSeenMap[person.uid] ?? person.lastSeenAt;
              const initials = person.displayName.slice(0, 2).toUpperCase();
              const isOpening =
                startDmMutation.isPending &&
                startDmMutation.variables === person.uid;

              return (
                <Card
                  key={person.uid}
                  className="border-wa-divider bg-wa-sidebar transition hover:shadow-md"
                >
                  <CardContent className="flex flex-col items-center gap-3 p-5 text-center">
                    <div className="relative">
                      <Avatar className="h-16 w-16 border-2 border-wa-green/25">
                        <AvatarImage
                          src={person.photoURL || "/user.png"}
                          alt={person.displayName}
                        />
                        <AvatarFallback className="bg-wa-green/15 text-lg font-semibold text-wa-teal">
                          {initials}
                        </AvatarFallback>
                      </Avatar>
                      {isOnline && (
                        <span
                          aria-label="Online"
                          className="absolute bottom-0 right-0 h-3.5 w-3.5 rounded-full border-2 border-wa-sidebar bg-wa-badge"
                        />
                      )}
                    </div>

                    <div className="w-full min-w-0">
                      <div className="flex items-center justify-center gap-1.5">
                        <h2 className="truncate text-base font-semibold text-foreground">
                          {person.displayName}
                        </h2>
                        {isMe && (
                          <Badge className="bg-wa-green/15 px-1.5 py-0 text-[10px] text-wa-teal hover:bg-wa-green/15">
                            You
                          </Badge>
                        )}
                      </div>
                      <p
                        className={cn(
                          "mt-0.5 text-[11px] font-medium",
                          isOnline ? "text-wa-green" : "text-muted-foreground"
                        )}
                      >
                        {formatLastSeen(lastSeenIso, isOnline)}
                      </p>
                      <p className="mt-1.5 line-clamp-2 min-h-[32px] text-xs text-muted-foreground">
                        {person.about || "Hey there! I am using Convo."}
                      </p>
                    </div>

                    {isMe ? (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => router.push("/settings")}
                        className="mt-1 w-full"
                      >
                        Edit profile
                      </Button>
                    ) : (
                      <Button
                        type="button"
                        size="sm"
                        disabled={startDmMutation.isPending}
                        onClick={() => void handleMessage(person.uid)}
                        className="mt-1 w-full bg-wa-green text-white hover:bg-wa-teal"
                      >
                        {isOpening ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <MessageSquareText className="h-4 w-4" />
                        )}
                        <span>Message</span>
                        <Lock className="ml-auto h-3 w-3 opacity-80" />
                      </Button>
                    )}
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}

        {!isLoading && filtered.length === 0 && (
          <p className="py-12 text-center text-sm text-muted-foreground">
            No people match your search.
          </p>
        )}
      </div>
    </div>
  );
};

export default PeopleView;
