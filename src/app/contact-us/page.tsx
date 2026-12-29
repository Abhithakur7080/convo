import type { Metadata } from "next";
import ProtectedRoute from "@/components/ProtectedRoute";
import ContactForm from "./ContactForm";

export const metadata: Metadata = {
  title: "Convo - Support",
};

export default function ContactUsPage() {
  return (
    <ProtectedRoute>
      <ContactForm />
    </ProtectedRoute>
  );
}
