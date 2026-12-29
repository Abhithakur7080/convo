import type { Metadata } from "next";
import { NO_INDEX_ROBOTS } from "@/lib/seo";
import ProtectedRoute from "@/components/ProtectedRoute";
import ReelsView from "./ReelsView";

export const metadata: Metadata = {
  title: "Reels",
  robots: NO_INDEX_ROBOTS,
};

export default function ReelsPage() {
  return (
    <ProtectedRoute>
      <ReelsView />
    </ProtectedRoute>
  );
}
