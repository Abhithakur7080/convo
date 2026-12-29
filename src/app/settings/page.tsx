import type { Metadata } from "next";
import { NO_INDEX_ROBOTS } from "@/lib/seo";
import ProtectedRoute from "@/components/ProtectedRoute";
import SettingsView from "./SettingsView";

export const metadata: Metadata = {
  title: "Profile & Settings",
  robots: NO_INDEX_ROBOTS,
};

export default function SettingsPage() {
  return (
    <ProtectedRoute>
      <SettingsView />
    </ProtectedRoute>
  );
}
