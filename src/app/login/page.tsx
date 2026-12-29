import type { Metadata } from "next";
import LoginForm from "./LoginForm";

export const metadata: Metadata = {
  title: "Convo - Sign in",
};

export default function LoginPage() {
  return <LoginForm />;
}
