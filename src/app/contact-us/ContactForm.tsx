"use client";

import { useState, type ChangeEvent, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Headset, Loader2, SendHorizontal } from "lucide-react";
import toast from "react-hot-toast";
import Input from "@/components/form/Input";
import { useAuthContext } from "@/config/AuthContext";
import { useContactMutation } from "@/hooks/useContactMutation";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

interface ContactFormData {
  subject: string;
  message: string;
}

const ContactForm = () => {
  const { user } = useAuthContext();
  const [userData, setUserData] = useState<ContactFormData>({
    subject: "",
    message: "",
  });
  const router = useRouter();
  const contactMutation = useContactMutation();

  const handleChange = (
    e: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>
  ) => {
    const { name, value } = e.target;
    setUserData((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!userData.subject || !userData.message) {
      toast.error("Please fill in subject and message.");
      return;
    }

    try {
      await contactMutation.mutateAsync({
        subject: userData.subject,
        message: userData.message,
      });
      toast.success("Your message has been saved!");
      setUserData({ subject: "", message: "" });
      router.push("/");
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Failed to send message"
      );
    }
  };

  return (
    <div className="wa-wallpaper flex min-h-full w-full items-center justify-center p-4 sm:p-8">
      <Card className="w-full max-w-lg animate-scale-up-center overflow-hidden border-wa-divider bg-card shadow-lg">
        <CardHeader className="flex flex-row items-center gap-3 space-y-0 border-b border-wa-divider bg-wa-panel px-6 py-4">
          <div className="flex h-11 w-11 items-center justify-center rounded-full bg-wa-green/15 text-wa-green">
            <Headset className="h-5 w-5" />
          </div>
          <div>
            <CardTitle className="text-base font-semibold text-foreground">
              Feedback &amp; Support
            </CardTitle>
            <p className="text-xs text-muted-foreground">
              Signed in as {user?.displayName} ({user?.email})
            </p>
          </div>
        </CardHeader>
        <CardContent className="p-6">
          <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
            <Input
              type="text"
              label="full name"
              id="displayName"
              name="displayName"
              value={user?.displayName ?? ""}
              disabled
            />
            <Input
              type="email"
              label="Email address"
              id="email"
              name="email"
              value={user?.email ?? ""}
              disabled
            />
            <Input
              type="text"
              label="subject"
              id="subject"
              name="subject"
              value={userData.subject}
              onChange={handleChange}
            />
            <Input
              Varient="textarea"
              type="text"
              label="message"
              id="message"
              name="message"
              value={userData.message}
              onChange={handleChange}
            />
            <Button
              type="submit"
              disabled={contactMutation.isPending}
              className="w-full bg-wa-green text-white hover:bg-wa-teal"
            >
              {contactMutation.isPending ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <SendHorizontal className="h-4 w-4" />
              )}
              <span>
                {contactMutation.isPending ? "Sending..." : "Send message"}
              </span>
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
};

export default ContactForm;
