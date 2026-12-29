import type { Metadata } from "next";
import { NO_INDEX_ROBOTS } from "@/lib/seo";
import ProtectedRoute from "@/components/ProtectedRoute";
import PeopleView from "./PeopleView";

export const metadata: Metadata = {
  title: "People",
  robots: NO_INDEX_ROBOTS,
};

export default function PeoplePage() {
  return (
    <ProtectedRoute>
      <PeopleView />
    </ProtectedRoute>
  );
}
