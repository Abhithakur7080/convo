import type { Metadata } from "next";
import ProtectedRoute from "@/components/ProtectedRoute";
import SettingsView from "./SettingsView";

export const metadata: Metadata = {
  title: "Convo - Profile & Settings",
};

export default function SettingsPage() {
  return (
    <ProtectedRoute>
      <SettingsView />
    </ProtectedRoute>
  );
}
