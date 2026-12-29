import type { Metadata } from "next";
import ProtectedRoute from "@/components/ProtectedRoute";
import PeopleView from "./PeopleView";

export const metadata: Metadata = {
  title: "Convo - People",
};

export default function PeoplePage() {
  return (
    <ProtectedRoute>
      <PeopleView />
    </ProtectedRoute>
  );
}
