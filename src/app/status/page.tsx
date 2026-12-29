import type { Metadata } from "next";
import ProtectedRoute from "@/components/ProtectedRoute";
import StatusView from "./StatusView";

export const metadata: Metadata = {
  title: "Convo - Status",
};

export default function StatusPage() {
  return (
    <ProtectedRoute>
      <StatusView />
    </ProtectedRoute>
  );
}
