import type { Metadata } from "next";
import Sidebar from "@/components/Sidebar";
import Chat from "@/components/Chat";
import ProtectedRoute from "@/components/ProtectedRoute";

export const metadata: Metadata = {
  title: "Chats & Channels",
  description:
    "Send end-to-end encrypted direct messages, chat in group rooms, react, reply, forward, and start instant voice or video calls on Convo.",
  alternates: { canonical: "/" },
};

export default function HomePage() {
  return (
    <ProtectedRoute>
      <div className="flex h-full w-full overflow-hidden bg-wa-sidebar">
        <Sidebar />
        <Chat />
      </div>
    </ProtectedRoute>
  );
}
