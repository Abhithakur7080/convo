import type { Metadata } from "next";
import { NO_INDEX_ROBOTS } from "@/lib/seo";
import ProtectedRoute from "@/components/ProtectedRoute";
import ChannelsView from "./ChannelsView";

export const metadata: Metadata = {
  title: "Channels",
  robots: NO_INDEX_ROBOTS,
};

export default function ChannelsPage() {
  return (
    <ProtectedRoute>
      <ChannelsView />
    </ProtectedRoute>
  );
}
