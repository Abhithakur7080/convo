"use client";

import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  CheckCheck,
  CheckSquare,
  Loader2,
  LogOut,
  MessageSquarePlus,
  MoreVertical,
  Search,
  Star,
  Trash2,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import toast from "react-hot-toast";
import { useAuthContext } from "@/config/AuthContext";
import { useCreateChannelMutation } from "@/hooks/useForum";
import { usePeopleQuery, useStartDirectChatMutation } from "@/hooks/useSocial";
import { useChatPrefs } from "@/hooks/useChatPrefs";
import { useAppDispatch } from "@/redux/hooks";
import { closeMobileChat, setActiveChannel } from "@/redux/chatSlice";
import AboutAppModal from "@/components/AboutAppModal";
import ConvoLogo from "@/components/ConvoLogo";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

interface NavbarProps {
  onEnterSelectChats: () => void;
}

const Navbar = ({ onEnterSelectChats }: NavbarProps) => {
  const { user, logout } = useAuthContext();
  const createChannelMutation = useCreateChannelMutation();
  const startDmMutation = useStartDirectChatMutation();
  const { data: people = [] } = usePeopleQuery();
  const { prefs, markAllRead, toggleStarMessage } = useChatPrefs();
  const dispatch = useAppDispatch();
  const router = useRouter();

  const [menuOpen, setMenuOpen] = useState(false);
  const [groupDialogOpen, setGroupDialogOpen] = useState(false);
  const [newChatOpen, setNewChatOpen] = useState(false);
  const [starredOpen, setStarredOpen] = useState(false);
  const [aboutOpen, setAboutOpen] = useState(false);

  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [contactQuery, setContactQuery] = useState("");

  const menuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!menuOpen) return;
    const onDocClick = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", onDocClick);
    return () => document.removeEventListener("mousedown", onDocClick);
  }, [menuOpen]);

  const otherPeople = useMemo(() => {
    const q = contactQuery.trim().toLowerCase();
    return people.filter(
      (p) =>
        p.uid !== user?.uid &&
        (!q ||
          p.displayName.toLowerCase().includes(q) ||
          p.email.toLowerCase().includes(q))
    );
  }, [people, user?.uid, contactQuery]);

  const handleCreateGroup = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (name.trim().length < 2) {
      toast.error("Group name must be at least 2 characters");
      return;
    }

    try {
      await createChannelMutation.mutateAsync({
        name: name.trim(),
        description: description.trim(),
      });
      setName("");
      setDescription("");
      setGroupDialogOpen(false);
    } catch {
      // Handled by mutation onError toast.
    }
  };

  const handleStartDm = async (personUid: string) => {
    try {
      await startDmMutation.mutateAsync(personUid);
      setNewChatOpen(false);
      setContactQuery("");
    } catch {
      // Handled by mutation onError toast.
    }
  };

  const handleLogout = async () => {
    setMenuOpen(false);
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

  return (
    <>
      <div className="relative z-20 flex h-[60px] shrink-0 items-center justify-between bg-wa-sidebar px-4">
        <div className="flex min-w-0 items-center gap-2.5">
          <button
            type="button"
            onClick={() => setAboutOpen(true)}
            title="About Convo"
            aria-label="About Convo"
            className="shrink-0 rounded-full transition active:scale-95 sm:hidden"
          >
            <ConvoLogo size={26} variant="badge" />
          </button>
          <h1 className="truncate text-[22px] font-bold tracking-tight text-foreground">
            Chats
          </h1>
        </div>

        <div className="flex items-center gap-1.5">
          {/* ⋮ Chats More Menu */}
          <div ref={menuRef} className="relative">
            <button
              type="button"
              onClick={() => setMenuOpen((v) => !v)}
              title="Menu"
              aria-label="Chats menu"
              className={cn(
                "flex h-9 w-9 items-center justify-center rounded-full text-wa-icon transition-all hover:bg-wa-active active:scale-95",
                menuOpen && "bg-wa-active text-foreground"
              )}
            >
              <MoreVertical className="h-[20px] w-[20px]" />
            </button>

            {menuOpen && (
              <div className="absolute right-0 top-11 z-50 w-56 origin-top-right animate-menu-in rounded-xl border border-wa-divider bg-popover py-1.5 text-[13.5px] text-popover-foreground shadow-2xl">
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    setGroupDialogOpen(true);
                  }}
                  className="flex w-full items-center gap-3 px-4 py-2 text-left hover:bg-wa-active"
                >
                  <UserPlus className="h-4 w-4 text-wa-icon" />
                  <span>New group</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    setStarredOpen(true);
                  }}
                  className="flex w-full items-center justify-between gap-3 px-4 py-2 text-left hover:bg-wa-active"
                >
                  <span className="flex items-center gap-3">
                    <Star className="h-4 w-4 text-wa-icon" />
                    <span>Starred messages</span>
                  </span>
                  {prefs.starred.length > 0 && (
                    <span className="rounded-full bg-wa-panel px-1.5 py-0.5 text-[10px] font-semibold text-muted-foreground">
                      {prefs.starred.length}
                    </span>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    onEnterSelectChats();
                  }}
                  className="flex w-full items-center gap-3 px-4 py-2 text-left hover:bg-wa-active"
                >
                  <CheckSquare className="h-4 w-4 text-wa-icon" />
                  <span>Select chats</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    markAllRead();
                    toast.success("All chats marked as read");
                  }}
                  className="flex w-full items-center gap-3 px-4 py-2 text-left hover:bg-wa-active"
                >
                  <CheckCheck className="h-4 w-4 text-wa-icon" />
                  <span>Mark all as read</span>
                </button>

                <div className="my-1 border-t border-wa-divider" />

                <button
                  type="button"
                  onClick={() => void handleLogout()}
                  className="flex w-full items-center gap-3 px-4 py-2 text-left text-destructive hover:bg-destructive/10"
                >
                  <LogOut className="h-4 w-4" />
                  <span>Log out</span>
                </button>
              </div>
            )}
          </div>

          {/* Green New Chat Button (WhatsApp Desktop style) */}
          <button
            type="button"
            onClick={() => setNewChatOpen(true)}
            title="New chat"
            aria-label="New chat"
            className="flex h-9 w-9 items-center justify-center rounded-full bg-wa-green text-white shadow-xs transition-all hover:bg-wa-teal active:scale-95"
          >
            <MessageSquarePlus className="h-[19px] w-[19px]" />
          </button>

          {/* Mobile: tap avatar to open Profile & Settings */}
          {user && (
            <Link
              href="/settings"
              title="Profile & Settings"
              aria-label="Profile & Settings"
              className="sm:hidden"
            >
              <Avatar className="h-9 w-9 border border-wa-divider bg-wa-green/15 transition active:scale-95">
                <AvatarImage
                  src={user.photoURL || "/user.png"}
                  alt={user.displayName}
                />
                <AvatarFallback className="bg-wa-green/15 text-xs font-semibold text-wa-teal">
                  {(user.displayName ?? "U").slice(0, 2).toUpperCase()}
                </AvatarFallback>
              </Avatar>
            </Link>
          )}
        </div>
      </div>

      {/* New Chat Modal */}
      {newChatOpen && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => setNewChatOpen(false)}
          className="fixed inset-0 z-50 flex animate-fade-in items-end justify-center bg-black/50 p-0 backdrop-blur-[1px] sm:items-center sm:p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="flex max-h-[85dvh] w-full max-w-sm animate-slide-up flex-col overflow-hidden rounded-t-3xl border border-wa-divider bg-card pb-[env(safe-area-inset-bottom)] shadow-2xl sm:max-h-[75vh] sm:animate-scale-up-center sm:rounded-xl sm:pb-0"
          >
            <div
              aria-hidden="true"
              className="mx-auto mt-2.5 h-1 w-10 shrink-0 rounded-full bg-wa-divider sm:hidden"
            />
            <div className="flex items-center justify-between border-b border-wa-divider px-4 py-3">
              <h2 className="text-base font-semibold text-foreground">
                New chat
              </h2>
              <button
                type="button"
                onClick={() => setNewChatOpen(false)}
                aria-label="Close"
                className="text-wa-icon hover:text-foreground"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="border-b border-wa-divider p-3">
              <div className="flex items-center rounded-lg bg-wa-panel px-3 py-1.5">
                <Search className="mr-2 h-4 w-4 text-wa-icon" />
                <input
                  type="text"
                  autoFocus
                  value={contactQuery}
                  onChange={(e) => setContactQuery(e.target.value)}
                  placeholder="Search people..."
                  className="w-full bg-transparent text-sm text-foreground outline-none placeholder:text-muted-foreground"
                />
              </div>
            </div>
            <div className="thin-scrollbar flex-1 overflow-y-auto p-2">
              <button
                type="button"
                onClick={() => {
                  setNewChatOpen(false);
                  setGroupDialogOpen(true);
                }}
                className="mb-1 flex w-full items-center gap-3 rounded-lg px-2.5 py-2 text-left transition hover:bg-wa-hover"
              >
                <span className="flex h-10 w-10 items-center justify-center rounded-full bg-wa-green text-white">
                  <Users className="h-4 w-4" />
                </span>
                <span className="text-sm font-medium text-foreground">
                  New group
                </span>
              </button>
              <p className="px-2.5 pb-1 pt-2 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                People on Convo
              </p>
              {otherPeople.map((person) => (
                <button
                  key={person.uid}
                  type="button"
                  disabled={startDmMutation.isPending}
                  onClick={() => void handleStartDm(person.uid)}
                  className="flex w-full items-center gap-3 rounded-lg px-2.5 py-2 text-left transition hover:bg-wa-hover disabled:opacity-60"
                >
                  <Avatar className="h-10 w-10 border border-wa-divider">
                    <AvatarImage
                      src={person.photoURL || "/user.png"}
                      alt={person.displayName}
                    />
                    <AvatarFallback className="bg-wa-green/15 text-xs font-semibold text-wa-teal">
                      {person.displayName.slice(0, 2).toUpperCase()}
                    </AvatarFallback>
                  </Avatar>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-foreground">
                      {person.displayName}
                    </p>
                    <p className="truncate text-xs text-muted-foreground">
                      {person.about || "Available"}
                    </p>
                  </div>
                </button>
              ))}
              {otherPeople.length === 0 && (
                <p className="py-6 text-center text-xs text-muted-foreground">
                  No matching people found.
                </p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* New Group Modal */}
      {groupDialogOpen && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => setGroupDialogOpen(false)}
          className="fixed inset-0 z-50 flex animate-fade-in items-end justify-center bg-black/50 p-0 backdrop-blur-[1px] sm:items-center sm:p-4"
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
              <h2 className="text-base font-semibold text-foreground">
                Create a new group
              </h2>
              <button
                type="button"
                onClick={() => setGroupDialogOpen(false)}
                aria-label="Close"
                className="text-wa-icon hover:text-foreground"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form
              onSubmit={(e) => void handleCreateGroup(e)}
              className="space-y-3"
            >
              <Input
                type="text"
                placeholder="Group name (e.g. Weekend Trip)"
                value={name}
                maxLength={40}
                onChange={(e) => setName(e.target.value)}
                autoFocus
              />
              <Input
                type="text"
                placeholder="Description (optional)"
                value={description}
                maxLength={140}
                onChange={(e) => setDescription(e.target.value)}
              />
              <div className="flex justify-end gap-2 pt-1">
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => setGroupDialogOpen(false)}
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  disabled={createChannelMutation.isPending}
                  className="bg-wa-green text-white hover:bg-wa-teal"
                >
                  {createChannelMutation.isPending && (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  )}
                  <span>Create group</span>
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Starred Messages Modal */}
      {starredOpen && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => setStarredOpen(false)}
          className="fixed inset-0 z-50 flex animate-fade-in items-end justify-center bg-black/50 p-0 backdrop-blur-[1px] sm:items-center sm:p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="flex max-h-[85dvh] w-full max-w-md animate-slide-up flex-col overflow-hidden rounded-t-3xl border border-wa-divider bg-card pb-[env(safe-area-inset-bottom)] shadow-2xl sm:max-h-[75vh] sm:animate-scale-up-center sm:rounded-xl sm:pb-0"
          >
            <div
              aria-hidden="true"
              className="mx-auto mt-2.5 h-1 w-10 shrink-0 rounded-full bg-wa-divider sm:hidden"
            />
            <div className="flex items-center justify-between border-b border-wa-divider px-4 py-3">
              <div className="flex items-center gap-2">
                <Star className="h-4 w-4 fill-amber-400 text-amber-400" />
                <h2 className="text-base font-semibold text-foreground">
                  Starred messages
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setStarredOpen(false)}
                aria-label="Close"
                className="text-wa-icon hover:text-foreground"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="thin-scrollbar flex-1 space-y-2 overflow-y-auto p-3">
              {prefs.starred.length === 0 ? (
                <div className="py-10 text-center">
                  <Star className="mx-auto mb-2 h-8 w-8 text-muted-foreground/50" />
                  <p className="text-sm font-medium text-foreground">
                    No starred messages yet
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Open a message menu and tap Star to save it here.
                  </p>
                </div>
              ) : (
                prefs.starred.map((item) => (
                  <div
                    key={item.id}
                    className="rounded-xl border border-wa-divider bg-wa-panel/50 p-3"
                  >
                    <div className="mb-1 flex items-center justify-between gap-2 text-[11px] text-muted-foreground">
                      <button
                        type="button"
                        onClick={() => {
                          dispatch(
                            setActiveChannel({
                              channelId: item.channelId,
                              openMobile: true,
                            })
                          );
                          setStarredOpen(false);
                        }}
                        className="font-semibold text-wa-green hover:underline"
                      >
                        {item.senderName} in {item.channelName}
                      </button>
                      <div className="flex items-center gap-2">
                        <span>{item.time}</span>
                        <button
                          type="button"
                          onClick={() => toggleStarMessage(item)}
                          aria-label="Remove star"
                          className="text-wa-icon hover:text-destructive"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                    <p className="whitespace-pre-wrap text-sm text-foreground">
                      {item.text}
                    </p>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
      <AboutAppModal open={aboutOpen} onClose={() => setAboutOpen(false)} />
    </>
  );
};

export default Navbar;
