"use client";

import { useState, type ChangeEvent, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Loader2, Lock, UserPlus } from "lucide-react";
import toast from "react-hot-toast";
import Input from "@/components/form/Input";
import ConvoLogo from "@/components/ConvoLogo";
import { useRegisterMutation } from "@/hooks/useAuthMutations";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

interface RegisterData {
  displayName: string;
  email: string;
  password: string;
}

const RegisterForm = () => {
  const [userData, setUserData] = useState<RegisterData>({
    displayName: "",
    email: "",
    password: "",
  });
  const router = useRouter();
  const registerMutation = useRegisterMutation();

  const handleChange = (
    e: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>
  ) => {
    const { name, value } = e.target;
    setUserData((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!userData.displayName || !userData.email || !userData.password) {
      toast.error("Please fill all required fields");
      return;
    }

    if (userData.password.length < 6) {
      toast.error("Password must be at least 6 characters");
      return;
    }

    try {
      await registerMutation.mutateAsync({
        displayName: userData.displayName,
        email: userData.email,
        password: userData.password,
      });
      setUserData({ displayName: "", email: "", password: "" });
      toast.success("Account created! Welcome to Convo.");
      router.replace("/");
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Failed to sign up"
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
        <CardContent className="grid grid-cols-1 gap-8 p-6 sm:p-10 md:grid-cols-[0.95fr_1fr]">
          <div className="flex flex-col justify-between gap-6 md:border-r md:border-wa-divider md:pr-8">
            <div className="space-y-3">
              <div className="flex h-12 w-12 items-center justify-center rounded-full bg-wa-green/15 text-wa-green">
                <UserPlus className="h-6 w-6" />
              </div>
              <h1 className="text-2xl font-light tracking-tight text-foreground sm:text-3xl">
                Create your account
              </h1>
              <p className="text-sm leading-relaxed text-muted-foreground">
                Join Convo to message anyone directly, hang out in group
                channels, share daily Status updates, and post Reels. You can
                add a profile photo anytime in Settings.
              </p>
            </div>

            <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <Lock className="h-3.5 w-3.5 text-wa-green" />
              <span>Your account and messages stay private and protected</span>
            </div>
          </div>

          <div className="flex flex-col justify-center">
            <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
              <Input
                type="text"
                label="Full name"
                id="displayName"
                name="displayName"
                value={userData.displayName}
                onChange={handleChange}
              />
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
                disabled={registerMutation.isPending}
                className="w-full bg-wa-green text-white hover:bg-wa-teal"
              >
                {registerMutation.isPending && (
                  <Loader2 className="h-4 w-4 animate-spin" />
                )}
                <span>
                  {registerMutation.isPending ? "Creating account..." : "Sign up"}
                </span>
              </Button>
            </form>

            <p className="mt-5 text-center text-sm text-muted-foreground">
              Already have an account?{" "}
              <Link
                href="/login"
                className="font-semibold text-wa-green hover:underline"
              >
                Sign in
              </Link>
            </p>
            <p className="mt-4 text-center text-[11px] leading-relaxed text-muted-foreground">
              By creating an account, you agree to our{" "}
              <Link href="/terms" className="font-medium text-foreground hover:underline">
                Terms &amp; Conditions
              </Link>{" "}
              and{" "}
              <Link href="/privacy" className="font-medium text-foreground hover:underline">
                Privacy Policy
              </Link>
              .
            </p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};

export default RegisterForm;
