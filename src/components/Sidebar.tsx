"use client";

import { useState } from "react";
import Navbar from "./Navbar";
import Search from "./Search";
import { useAppSelector } from "@/redux/hooks";
import { chatSelector } from "@/redux/chatSlice";
import { cn } from "@/lib/utils";

const Sidebar = () => {
  const { mobileChatOpen } = useAppSelector(chatSelector);
  const [selectChatsMode, setSelectChatsMode] = useState(false);

  return (
    <aside
      className={cn(
        "h-full w-full shrink-0 flex-col border-r border-wa-divider bg-wa-sidebar sm:flex sm:w-[320px] lg:w-[380px]",
        mobileChatOpen ? "hidden" : "flex"
      )}
    >
      <Navbar onEnterSelectChats={() => setSelectChatsMode(true)} />
      <Search
        selectMode={selectChatsMode}
        onExitSelectMode={() => setSelectChatsMode(false)}
      />
    </aside>
  );
};

export default Sidebar;
