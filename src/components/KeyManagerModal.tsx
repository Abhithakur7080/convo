"use client";

import { useState, type FormEvent } from "react";
import {
  Check,
  Copy,
  KeyRound,
  Lock,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  X,
} from "lucide-react";
import toast from "react-hot-toast";
import { buildEncryptedInviteUrl, type ChannelKeyInfo } from "@/lib/e2ee";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";

interface KeyManagerModalProps {
  open: boolean;
  onClose: () => void;
  channelId: string;
  channelName: string;
  keyInfo: ChannelKeyInfo | null;
  onSetPassphrase: (passphrase: string) => Promise<string>;
  onGenerateRandomKey: () => string;
  onResetDefault: () => void;
}

const KeyManagerModal = ({
  open,
  onClose,
  channelId,
  channelName,
  keyInfo,
  onSetPassphrase,
  onGenerateRandomKey,
  onResetDefault,
}: KeyManagerModalProps) => {
  const [passphrase, setPassphrase] = useState("");
  const [saving, setSaving] = useState(false);
  const [copied, setCopied] = useState(false);

  if (!open) return null;

  const handlePassphraseSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (passphrase.trim().length < 4) {
      toast.error("Passphrase must be at least 4 characters");
      return;
    }

    setSaving(true);
    try {
      await onSetPassphrase(passphrase.trim());
      setPassphrase("");
      toast.success(`Private E2EE key set for #${channelName}`);
    } catch {
      toast.error("Failed to derive key");
    } finally {
      setSaving(false);
    }
  };

  const handleCopyInvite = async () => {
    if (!keyInfo) return;
    try {
      const inviteUrl = buildEncryptedInviteUrl(channelId, keyInfo.keyB64);
      await navigator.clipboard.writeText(inviteUrl);
      setCopied(true);
      toast.success("Private invite link copied!");
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error("Could not copy link");
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      onClick={onClose}
      className="fixed inset-0 z-50 flex animate-fade-in items-end justify-center bg-black/55 p-0 backdrop-blur-[1px] sm:items-center sm:p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="max-h-[88dvh] w-full max-w-md animate-slide-up overflow-y-auto rounded-t-3xl border border-wa-divider bg-card px-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] pt-3 shadow-2xl sm:animate-scale-up-center sm:rounded-xl sm:p-5"
      >
        <div
          aria-hidden="true"
          className="mx-auto mb-3 h-1 w-10 rounded-full bg-wa-divider sm:hidden"
        />
        <div className="mb-4 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-full bg-wa-green/15 text-wa-green">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-foreground">
                End-to-End Encryption
              </h2>
              <p className="text-xs text-muted-foreground">
                Private &amp; secured &bull; {channelName}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="text-wa-icon hover:text-foreground"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Active key fingerprint card */}
        <div className="rounded-xl border border-wa-divider bg-wa-panel p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-muted-foreground">
              {keyInfo?.label ?? "Loading key..."}
            </span>
            <span className="inline-flex items-center gap-1 rounded-full bg-wa-green/15 px-2 py-0.5 text-[11px] font-medium text-wa-teal dark:text-[#d9fdd3]">
              <Lock className="h-3 w-3" />
              {keyInfo?.isCustom ? "Private Passphrase" : "Default Security"}
            </span>
          </div>

          <p className="mt-2 font-mono text-lg font-semibold tracking-widest text-foreground">
            {keyInfo?.fingerprint ?? "---- ----"}
          </p>
          <p className="mt-1 text-[11.5px] leading-relaxed text-muted-foreground">
            {keyInfo?.isCustom
              ? "Only people with this security code or invite link can read new messages and photos in this chat."
              : "Messages and photos stay private in this chat. Set a personal passphrase below if you want an extra lock."}
          </p>

          <Button
            type="button"
            size="sm"
            onClick={() => void handleCopyInvite()}
            disabled={!keyInfo}
            className="mt-3 w-full bg-wa-green text-white hover:bg-wa-teal"
          >
            {copied ? (
              <Check className="h-4 w-4" />
            ) : (
              <Copy className="h-4 w-4" />
            )}
            <span>
              {copied
                ? "Invite link copied!"
                : "Copy private invite link"}
            </span>
          </Button>
        </div>

        <Separator className="my-4 bg-wa-divider" />

        {/* Set custom passphrase */}
        <form
          onSubmit={(e) => void handlePassphraseSubmit(e)}
          className="space-y-2.5"
        >
          <label
            htmlFor="e2ee-passphrase"
            className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground"
          >
            <KeyRound className="h-3.5 w-3.5" />
            <span>Set a private passphrase</span>
          </label>
          <div className="flex gap-2">
            <Input
              id="e2ee-passphrase"
              type="password"
              value={passphrase}
              onChange={(e) => setPassphrase(e.target.value)}
              placeholder="Enter shared secret passphrase"
              className="bg-wa-panel/50"
            />
            <Button
              type="submit"
              disabled={saving}
              className="shrink-0 bg-wa-green text-white hover:bg-wa-teal"
            >
              {saving ? "Deriving..." : "Apply"}
            </Button>
          </div>
        </form>

        <div className="mt-3 flex flex-wrap gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => {
              onGenerateRandomKey();
              toast.success("Generated a new security code! Share the invite link.");
            }}
            className="flex-1"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            <span>New security code</span>
          </Button>
          {keyInfo?.isCustom && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => {
                onResetDefault();
                toast.success("Reset to standard encryption");
              }}
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Use default</span>
            </Button>
          )}
        </div>
      </div>
    </div>
  );
};

export default KeyManagerModal;
