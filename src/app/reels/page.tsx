import type { Metadata } from "next";
import ProtectedRoute from "@/components/ProtectedRoute";
import ReelsView from "./ReelsView";

export const metadata: Metadata = {
  title: "Convo - Reels",
};

export default function ReelsPage() {
  return (
    <ProtectedRoute>
      <ReelsView />
    </ProtectedRoute>
  );
}
