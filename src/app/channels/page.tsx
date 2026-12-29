import type { Metadata } from "next";
import ProtectedRoute from "@/components/ProtectedRoute";
import ChannelsView from "./ChannelsView";

export const metadata: Metadata = {
  title: "Convo - Channels",
};

export default function ChannelsPage() {
  return (
    <ProtectedRoute>
      <ChannelsView />
    </ProtectedRoute>
  );
}
