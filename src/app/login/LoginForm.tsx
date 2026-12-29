"use client";

import { useState, type ChangeEvent, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Loader2, Lock } from "lucide-react";
import toast from "react-hot-toast";
import Input from "@/components/form/Input";
import ConvoLogo from "@/components/ConvoLogo";
import { useLoginMutation } from "@/hooks/useAuthMutations";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

interface LoginData {
  email: string;
  password: string;
}

const LoginForm = () => {
  const [userData, setUserData] = useState<LoginData>({
    email: "",
    password: "",
  });
  const router = useRouter();
  const loginMutation = useLoginMutation();

  const handleChange = (
    e: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>
  ) => {
    const { name, value } = e.target;
    setUserData((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!userData.email || !userData.password) {
      toast.error("Please fill all required fields");
      return;
    }

    try {
      await loginMutation.mutateAsync({
        email: userData.email,
        password: userData.password,
      });
      setUserData({ email: "", password: "" });
      toast.success("Welcome back to Convo!");
      router.replace("/");
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Failed to sign in"
      );
    }
  };

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-4xl flex-col justify-center px-4 py-8">
      <div className="mb-8 flex items-center gap-3 text-white">
        <ConvoLogo
          size={38}
          variant="inverted"
          showWordmark
          wordmarkClassName="text-sm font-semibold uppercase tracking-widest text-white"
        />
      </div>

      <Card className="animate-scale-up-center overflow-hidden border-wa-divider bg-card shadow-xl">
        <CardContent className="grid grid-cols-1 gap-8 p-6 sm:p-10 md:grid-cols-[1.05fr_1fr]">
          <div className="flex flex-col justify-between gap-6 md:border-r md:border-wa-divider md:pr-8">
            <div className="space-y-3">
              <h1 className="text-2xl font-light tracking-tight text-foreground sm:text-3xl">
                Sign in to Convo
              </h1>
              <p className="text-sm leading-relaxed text-muted-foreground">
                Message friends directly, join group channels, share daily
                Status updates, and explore Reels — all in one private place.
              </p>
            </div>

            <div className="space-y-2 rounded-xl bg-wa-panel p-4 text-xs text-muted-foreground">
              <p className="font-semibold text-foreground">
                Private members-only messaging
              </p>
              <p className="leading-relaxed">
                Sign in with your account or create a new one to start direct
                chats, join group channels, call, and share Status updates &amp;
                Reels.
              </p>
            </div>

            <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <Lock className="h-3.5 w-3.5 text-wa-green" />
              <span>Your personal messages are end-to-end encrypted</span>
            </div>
          </div>

          <div className="flex flex-col justify-center">
            <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
              <Input
                type="email"
                label="Email address"
                id="email"
                name="email"
                value={userData.email}
                onChange={handleChange}
              />
              <Input
                type="password"
                label="Password"
                id="password"
                name="password"
                value={userData.password}
                onChange={handleChange}
              />
              <Button
                type="submit"
                disabled={loginMutation.isPending}
                className="w-full bg-wa-green text-white hover:bg-wa-teal"
              >
                {loginMutation.isPending && (
                  <Loader2 className="h-4 w-4 animate-spin" />
                )}
                <span>
                  {loginMutation.isPending ? "Signing in..." : "Sign in"}
                </span>
              </Button>
            </form>

            <p className="mt-5 text-center text-sm text-muted-foreground">
              New to Convo?{" "}
              <Link
                href="/register"
                className="font-semibold text-wa-green hover:underline"
              >
                Create an account
              </Link>
            </p>
            <div className="mt-4 flex items-center justify-center gap-3 text-[11px] text-muted-foreground">
              <Link href="/privacy" className="hover:text-foreground hover:underline">
                Privacy Policy
              </Link>
              <span>&bull;</span>
              <Link href="/terms" className="hover:text-foreground hover:underline">
                Terms &amp; Conditions
              </Link>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};

export default LoginForm;
