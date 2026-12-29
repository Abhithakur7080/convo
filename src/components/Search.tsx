"use client";

import { lazy, Suspense, useState } from "react";
import { ChevronDown, Lock, Search as SearchIcon, X } from "lucide-react";
import { useAppDispatch, useAppSelector } from "@/redux/hooks";
import { setSearchQuery, userSelector } from "@/redux/userSlice";
import { useChatPrefs, type ChatListTag } from "@/hooks/useChatPrefs";
import { cn } from "@/lib/utils";

const Users = lazy(() => import("./Users"));

export type ChatFilterTab = "all" | "unread" | "favourites" | "groups";

interface SearchProps {
  selectMode?: boolean;
  onExitSelectMode?: () => void;
}

const Search = ({ selectMode = false, onExitSelectMode }: SearchProps) => {
  const dispatch = useAppDispatch();
  const { searchQuery } = useAppSelector(userSelector);
  const { prefs } = useChatPrefs();
  const [filterTab, setFilterTab] = useState<ChatFilterTab>("all");
  const [listFilter, setListFilter] = useState<ChatListTag>("");
  const [listMenuOpen, setListMenuOpen] = useState(false);

  const unreadCount = prefs.unreadIds.length;

  const chips: { id: ChatFilterTab; label: string; count?: number }[] = [
    { id: "all", label: "All" },
    { id: "unread", label: "Unread", count: unreadCount },
    { id: "favourites", label: "Favourites" },
    { id: "groups", label: "Groups" },
  ];

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="space-y-2.5 border-b border-wa-divider px-3 pb-2.5">
        <div className="relative flex items-center rounded-full bg-wa-panel px-3.5 py-2">
          <SearchIcon className="mr-3 h-4 w-4 shrink-0 text-wa-icon" />
          <input
            type="text"
            value={searchQuery}
            placeholder="Search or start a new chat"
            onChange={(e) => dispatch(setSearchQuery(e.target.value))}
            className="w-full bg-transparent text-sm text-foreground outline-none placeholder:text-muted-foreground"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => dispatch(setSearchQuery(""))}
              aria-label="Clear search"
              className="ml-2 text-wa-icon hover:text-foreground"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        {/* WhatsApp-style filter pills */}
        <div className="relative flex flex-wrap items-center gap-1.5">
          {chips.map((chip) => {
            const active = filterTab === chip.id && !listFilter;
            return (
              <button
                key={chip.id}
                type="button"
                onClick={() => {
                  setFilterTab(chip.id);
                  setListFilter("");
                  setListMenuOpen(false);
                }}
                className={cn(
                  "inline-flex items-center gap-1 rounded-full border px-3 py-1 text-xs font-medium transition-all active:scale-95",
                  active
                    ? "border-wa-green/40 bg-wa-green/18 text-wa-teal dark:text-[#d9fdd3]"
                    : "border-wa-divider bg-wa-sidebar text-muted-foreground hover:bg-wa-hover hover:text-foreground"
                )}
              >
                <span>{chip.label}</span>
                {chip.count !== undefined && chip.count > 0 && (
                  <span className="text-[11px] font-semibold opacity-85">
                    {chip.count}
                  </span>
                )}
              </button>
            );
          })}

          <div className="relative">
            <button
              type="button"
              onClick={() => setListMenuOpen((v) => !v)}
              aria-label="Filter by list"
              className={cn(
                "inline-flex items-center gap-1 rounded-full border px-2 py-1 text-xs font-medium transition-all active:scale-95",
                listFilter
                  ? "border-wa-green/40 bg-wa-green/18 text-wa-teal dark:text-[#d9fdd3]"
                  : "border-wa-divider bg-wa-sidebar text-muted-foreground hover:bg-wa-hover"
              )}
            >
              {listFilter && <span>{listFilter}</span>}
              <ChevronDown className="h-3.5 w-3.5" />
            </button>
            {listMenuOpen && (
              <div className="absolute right-0 top-8 z-30 w-32 origin-top-right animate-menu-in rounded-xl border border-wa-divider bg-popover py-1 text-xs shadow-xl">
                {(["Friends", "Work", "Family"] as const).map((tag) => (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => {
                      setListFilter(tag);
                      setListMenuOpen(false);
                    }}
                    className={cn(
                      "flex w-full items-center px-3 py-1.5 text-left hover:bg-wa-active",
                      listFilter === tag && "font-semibold text-wa-green"
                    )}
                  >
                    {tag}
                  </button>
                ))}
                {listFilter && (
                  <button
                    type="button"
                    onClick={() => {
                      setListFilter("");
                      setListMenuOpen(false);
                    }}
                    className="flex w-full items-center border-t border-wa-divider px-3 py-1.5 text-left text-muted-foreground hover:bg-wa-active"
                  >
                    Clear list
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      <Suspense
        fallback={
          <div className="flex flex-1 items-center justify-center p-6">
            <span className="loader" />
          </div>
        }
      >
        <Users
          filterTab={filterTab}
          listFilter={listFilter}
          selectMode={selectMode}
          onExitSelectMode={onExitSelectMode}
        />
      </Suspense>

      <div className="flex items-center justify-center gap-1.5 border-t border-wa-divider px-3 py-2 text-[11px] text-muted-foreground">
        <Lock className="h-3 w-3 shrink-0 text-wa-green" />
        <span>End-to-end encrypted DMs &amp; channels</span>
      </div>
    </div>
  );
};

export default Search;
