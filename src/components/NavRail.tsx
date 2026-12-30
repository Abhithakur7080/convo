"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  CircleDashed,
  Clapperboard,
  LogOut,
  MessageSquareText,
  Phone,
  Radio,
  Settings,
  Users,
  type LucideIcon,
} from "lucide-react";
import toast from "react-hot-toast";
import { useAuthContext } from "@/config/AuthContext";
import { useAppDispatch } from "@/redux/hooks";
import { closeMobileChat } from "@/redux/chatSlice";
import { useCall } from "@/components/CallProvider";
import {
  useBroadcastChannelsQuery,
  useCallHistoryQuery,
  useStatusesQuery,
} from "@/hooks/useSocial";
import ConvoLogo from "@/components/ConvoLogo";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { cn } from "@/lib/utils";

interface RailItem {
  href: string;
  label: string;
  icon: LucideIcon;
  badgeCount?: number;
  showDot?: boolean;
  onClick?: () => void;
}

const NavRail = () => {
  const { user, logout } = useAuthContext();
  const { activeCalls } = useCall();
  const { data: callLogs = [] } = useCallHistoryQuery();
  const { data: statuses = [] } = useStatusesQuery();
  const { data: broadcastChannels = [] } = useBroadcastChannelsQuery();
  const dispatch = useAppDispatch();
  const pathname = usePathname();
  const router = useRouter();

  const missedCallsCount = user?.uid
    ? callLogs.filter(
        (log) =>
          log.callerId !== user.uid &&
          (log.status === "missed" || log.status === "declined")
      ).length
    : 0;
  const callsBadge = activeCalls.length > 0 ? activeCalls.length : missedCallsCount;

  const hasUnseenStatus = Boolean(
    user?.uid &&
      statuses.some(
        (s) => s.authorId !== user.uid && !s.viewerIds.includes(user.uid)
      )
  );

  const hasChannelUpdates = broadcastChannels.some(
    (c) => c.posts.length > 0
  );

  const primaryItems: RailItem[] = [
    {
      href: "/",
      label: "Chats",
      icon: MessageSquareText,
      onClick: () => dispatch(closeMobileChat()),
    },
    {
      href: "/calls",
      label: "Calls",
      icon: Phone,
      badgeCount: callsBadge,
    },
    {
      href: "/status",
      label: "Status",
      icon: CircleDashed,
      showDot: hasUnseenStatus && pathname !== "/status",
    },
    {
      href: "/channels",
      label: "Channels",
      icon: Radio,
      showDot: hasChannelUpdates && pathname !== "/channels",
    },
    {
      href: "/people",
      label: "People",
      icon: Users,
    },
  ];

  const secondaryItems: RailItem[] = [
    {
      href: "/reels",
      label: "Reels",
      icon: Clapperboard,
    },
  ];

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

  const initials = (user?.displayName ?? "U").slice(0, 2).toUpperCase();

  const renderItem = (
    {
      href,
      label,
      icon: Icon,
      badgeCount = 0,
      showDot = false,
      onClick,
    }: RailItem,
    mobileVisible = true
  ) => {
    const isActive = pathname === href;
    return (
      <Link
        key={href}
        href={href}
        onClick={onClick}
        title={label}
        aria-label={label}
        className={cn(
          "relative flex min-w-0 flex-1 flex-col items-center justify-center gap-0.5 py-1.5 text-wa-icon transition-all duration-150 active:scale-95 sm:h-10 sm:w-10 sm:flex-none sm:rounded-full sm:py-0 sm:hover:bg-wa-active",
          !mobileVisible && "hidden sm:flex",
          isActive && "sm:bg-wa-active"
        )}
      >
        <span
          className={cn(
            "relative flex h-7 w-12 items-center justify-center rounded-full transition-colors sm:h-auto sm:w-auto sm:rounded-none sm:bg-transparent",
            isActive && "bg-wa-green/15 sm:bg-transparent"
          )}
        >
          <Icon
            className={cn(
              "h-[20px] w-[20px] sm:h-[21px] sm:w-[21px]",
              isActive && "text-wa-green"
            )}
          />
          {badgeCount > 0 && (
            <span className="absolute -top-1 right-1 flex h-[16px] min-w-[16px] items-center justify-center rounded-full bg-wa-badge px-1 text-[9px] font-bold leading-none text-white ring-2 ring-wa-rail sm:-right-2 sm:-top-2 sm:h-[18px] sm:min-w-[18px] sm:text-[10px]">
              {badgeCount > 99 ? "99+" : badgeCount}
            </span>
          )}
          {badgeCount === 0 && showDot && (
            <span className="absolute right-2.5 top-0 h-2 w-2 rounded-full bg-wa-badge ring-2 ring-wa-rail sm:-right-0.5 sm:-top-0.5 sm:h-2.5 sm:w-2.5" />
          )}
        </span>
        <span
          className={cn(
            "truncate text-[10px] font-medium leading-tight sm:hidden",
            isActive ? "font-semibold text-wa-green" : "text-muted-foreground"
          )}
        >
          {label}
        </span>
      </Link>
    );
  };

  return (
    <nav
      aria-label="Workspace navigation"
      className="flex min-h-[62px] w-full shrink-0 flex-row items-center justify-around border-t border-wa-divider bg-wa-rail/95 px-1 pb-[env(safe-area-inset-bottom)] backdrop-blur-md sm:h-full sm:min-h-0 sm:w-16 sm:flex-col sm:justify-between sm:border-r sm:border-t-0 sm:bg-wa-rail sm:px-0 sm:py-3 sm:pb-3 sm:backdrop-blur-none"
    >
      <div className="flex w-full flex-row items-center justify-around sm:w-auto sm:flex-col sm:gap-2">
        <Link
          href="/"
          onClick={() => dispatch(closeMobileChat())}
          title="Convo"
          className="mb-1 hidden h-10 w-10 items-center justify-center rounded-full sm:flex"
        >
          <ConvoLogo size={32} variant="badge" />
        </Link>

        {primaryItems.map((item) => renderItem(item, true))}

        <div className="my-1 hidden h-px w-7 bg-wa-divider sm:block" />

        {secondaryItems.map((item) => renderItem(item, false))}

        {/* Mobile Settings tab sits inline in the bottom tab bar */}
        <Link
          href="/settings"
          title="Profile & Settings"
          aria-label="Profile & Settings"
          className="relative flex min-w-0 flex-1 flex-col items-center justify-center gap-0.5 py-1.5 text-wa-icon transition-all duration-150 active:scale-95 sm:hidden"
        >
          <span
            className={cn(
              "flex h-7 w-12 items-center justify-center rounded-full transition-colors",
              pathname === "/settings" && "bg-wa-green/15"
            )}
          >
            <Settings
              className={cn(
                "h-[20px] w-[20px]",
                pathname === "/settings" && "text-wa-green"
              )}
            />
          </span>
          <span
            className={cn(
              "truncate text-[10px] font-medium leading-tight",
              pathname === "/settings"
                ? "font-semibold text-wa-green"
                : "text-muted-foreground"
            )}
          >
            Settings
          </span>
        </Link>
      </div>

      <div className="hidden flex-col items-center gap-2 sm:flex">
        <Link
          href="/settings"
          title="Profile & Settings"
          aria-label="Profile & Settings"
          className={cn(
            "flex h-10 w-10 items-center justify-center rounded-full text-wa-icon transition-colors hover:bg-wa-active",
            pathname === "/settings" && "bg-wa-active text-wa-green"
          )}
        >
          <Settings className="h-[20px] w-[20px]" />
        </Link>

        {user && (
          <>
            <button
              type="button"
              onClick={() => void handleLogout()}
              title="Log out"
              aria-label="Log out"
              className="hidden h-10 w-10 items-center justify-center rounded-full text-wa-icon transition-colors hover:bg-destructive/15 hover:text-destructive sm:flex"
            >
              <LogOut className="h-[19px] w-[19px]" />
            </button>
            <Link
              href="/settings"
              title={`Signed in as ${user.displayName}`}
              className="hidden sm:block"
            >
              <Avatar className="h-9 w-9 border border-wa-divider bg-wa-green/15 ring-offset-2 transition hover:ring-2 hover:ring-wa-green/50">
                <AvatarImage
                  src={user.photoURL || "/user.png"}
                  alt={user.displayName}
                />
                <AvatarFallback className="bg-wa-green/15 text-xs font-semibold text-wa-teal">
                  {initials}
                </AvatarFallback>
              </Avatar>
            </Link>
          </>
        )}
      </div>
    </nav>
  );
};

export default NavRail;
