import type { Metadata } from "next";
import Sidebar from "@/components/Sidebar";
import Chat from "@/components/Chat";
import ProtectedRoute from "@/components/ProtectedRoute";

export const metadata: Metadata = {
  title: "Convo - Chats & Channels",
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
