import type { Metadata } from "next";
import { NO_INDEX_ROBOTS } from "@/lib/seo";
import ProtectedRoute from "@/components/ProtectedRoute";
import CallsView from "./CallsView";

export const metadata: Metadata = {
  title: "Calls",
  robots: NO_INDEX_ROBOTS,
};

export default function CallsPage() {
  return (
    <ProtectedRoute>
      <CallsView />
    </ProtectedRoute>
  );
}
