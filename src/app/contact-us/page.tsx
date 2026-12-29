import type { Metadata } from "next";
import { NO_INDEX_ROBOTS } from "@/lib/seo";
import ProtectedRoute from "@/components/ProtectedRoute";
import ContactForm from "./ContactForm";

export const metadata: Metadata = {
  title: "Support",
  robots: NO_INDEX_ROBOTS,
};

export default function ContactUsPage() {
  return (
    <ProtectedRoute>
      <ContactForm />
    </ProtectedRoute>
  );
}
