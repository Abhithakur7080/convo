import type { Metadata } from "next";
import ProtectedRoute from "@/components/ProtectedRoute";
import CallsView from "./CallsView";

export const metadata: Metadata = {
  title: "Convo - Calls",
};

export default function CallsPage() {
  return (
    <ProtectedRoute>
      <CallsView />
    </ProtectedRoute>
  );
}
