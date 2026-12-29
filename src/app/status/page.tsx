import type { Metadata } from "next";
import { NO_INDEX_ROBOTS } from "@/lib/seo";
import ProtectedRoute from "@/components/ProtectedRoute";
import StatusView from "./StatusView";

export const metadata: Metadata = {
  title: "Status",
  robots: NO_INDEX_ROBOTS,
};

export default function StatusPage() {
  return (
    <ProtectedRoute>
      <StatusView />
    </ProtectedRoute>
  );
}
