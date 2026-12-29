"use client";

export interface EncryptedPayload {
  ciphertext: string;
  iv: string;
  alg: "AES-256-GCM";
  keyFingerprint: string;
}

export interface ChannelKeyInfo {
  keyB64: string;
  fingerprint: string;
  isCustom: boolean;
  label: string;
}

const KEY_STORAGE_PREFIX = "convo-e2ee-key:";
const DEFAULT_FORUM_SECRET = "convo-global-forum-default-v1";
const PBKDF2_ITERATIONS = 100_000;

const cryptoKeyCache = new Map<string, CryptoKey>();
const fingerprintCache = new Map<string, string>();

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i] ?? 0);
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function base64UrlToBytes(b64url: string): Uint8Array<ArrayBuffer> {
  const padded = b64url
    .replace(/-/g, "+")
    .replace(/_/g, "/")
    .padEnd(Math.ceil(b64url.length / 4) * 4, "=");
  const binary = atob(padded);
  const buffer = new ArrayBuffer(binary.length);
  const bytes = new Uint8Array(buffer);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

export function generateRandomKeyBase64(): string {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  return bytesToBase64Url(bytes);
}

export async function deriveKeyBase64FromPassphrase(
  passphrase: string,
  channelId: string
): Promise<string> {
  const encoder = new TextEncoder();
  const keyMaterial = await crypto.subtle.importKey(
    "raw",
    encoder.encode(passphrase),
    "PBKDF2",
    false,
    ["deriveBits"]
  );

  const salt = encoder.encode(`convo-e2ee-v1:${channelId}`);
  const derivedBits = await crypto.subtle.deriveBits(
    {
      name: "PBKDF2",
      salt,
      iterations: PBKDF2_ITERATIONS,
      hash: "SHA-256",
    },
    keyMaterial,
    256
  );

  return bytesToBase64Url(new Uint8Array(derivedBits));
}

export async function importAesKey(keyB64: string): Promise<CryptoKey> {
  const cached = cryptoKeyCache.get(keyB64);
  if (cached) return cached;

  const raw = base64UrlToBytes(keyB64);
  if (raw.byteLength !== 32) {
    throw new Error("Encryption key must be 256 bits (32 bytes).");
  }

  const key = await crypto.subtle.importKey(
    "raw",
    raw,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"]
  );

  cryptoKeyCache.set(keyB64, key);
  return key;
}

export async function getKeyFingerprint(keyB64: string): Promise<string> {
  const cached = fingerprintCache.get(keyB64);
  if (cached) return cached;

  const raw = base64UrlToBytes(keyB64);
  const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", raw));
  const hex = Array.from(digest.slice(0, 4))
    .map((b) => b.toString(16).padStart(2, "0").toUpperCase())
    .join("");
  const formatted = `${hex.slice(0, 4)}-${hex.slice(4, 8)}`;
  fingerprintCache.set(keyB64, formatted);
  return formatted;
}

export async function encryptText(
  plaintext: string,
  keyB64: string
): Promise<EncryptedPayload> {
  const key = await importAesKey(keyB64);
  const iv = new Uint8Array(12);
  crypto.getRandomValues(iv);

  const encoder = new TextEncoder();
  const cipherBuffer = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv },
    key,
    encoder.encode(plaintext)
  );

  const fingerprint = await getKeyFingerprint(keyB64);

  return {
    ciphertext: bytesToBase64Url(new Uint8Array(cipherBuffer)),
    iv: bytesToBase64Url(iv),
    alg: "AES-256-GCM",
    keyFingerprint: fingerprint,
  };
}

export async function decryptText(
  ciphertext: string,
  iv: string,
  keyB64: string
): Promise<string | null> {
  try {
    const key = await importAesKey(keyB64);
    const plainBuffer = await crypto.subtle.decrypt(
      { name: "AES-GCM", iv: base64UrlToBytes(iv) },
      key,
      base64UrlToBytes(ciphertext)
    );
    return new TextDecoder().decode(plainBuffer);
  } catch {
    return null;
  }
}

export async function encryptFileForUpload(
  file: File,
  keyB64: string
): Promise<{ blob: Blob; iv: string; mimeType: string }> {
  const key = await importAesKey(keyB64);
  const iv = new Uint8Array(12);
  crypto.getRandomValues(iv);

  const plainBytes = await file.arrayBuffer();
  const cipherBuffer = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv },
    key,
    plainBytes
  );

  return {
    blob: new Blob([cipherBuffer], { type: "application/octet-stream" }),
    iv: bytesToBase64Url(iv),
    mimeType: file.type || "image/png",
  };
}

export async function decryptImageToObjectUrl(
  url: string,
  iv: string,
  mimeType: string,
  keyB64: string
): Promise<string | null> {
  try {
    const response = await fetch(url);
    if (!response.ok) return null;
    const cipherBytes = await response.arrayBuffer();
    const key = await importAesKey(keyB64);
    const plainBuffer = await crypto.subtle.decrypt(
      { name: "AES-GCM", iv: base64UrlToBytes(iv) },
      key,
      cipherBytes
    );
    const blob = new Blob([plainBuffer], { type: mimeType || "image/png" });
    return URL.createObjectURL(blob);
  } catch {
    return null;
  }
}

export function readStoredChannelKey(channelId: string): string | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage.getItem(`${KEY_STORAGE_PREFIX}${channelId}`);
  } catch {
    return null;
  }
}

export function storeChannelKey(channelId: string, keyB64: string): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(`${KEY_STORAGE_PREFIX}${channelId}`, keyB64);
  } catch {
    // Storage unavailable.
  }
}

export function clearStoredChannelKey(channelId: string): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(`${KEY_STORAGE_PREFIX}${channelId}`);
  } catch {
    // Storage unavailable.
  }
}

export async function resolveChannelKeyInfo(
  channelId: string
): Promise<ChannelKeyInfo> {
  const custom = readStoredChannelKey(channelId);
  if (custom) {
    const fingerprint = await getKeyFingerprint(custom);
    return {
      keyB64: custom,
      fingerprint,
      isCustom: true,
      label: "Private Passphrase",
    };
  }

  const defaultKey = await deriveKeyBase64FromPassphrase(
    DEFAULT_FORUM_SECRET,
    channelId
  );
  const fingerprint = await getKeyFingerprint(defaultKey);
  return {
    keyB64: defaultKey,
    fingerprint,
    isCustom: false,
    label: "Standard Encryption",
  };
}

export function buildEncryptedInviteUrl(
  channelId: string,
  keyB64: string
): string {
  const url = new URL(window.location.href);
  url.pathname = "/";
  url.search = `?channel=${encodeURIComponent(channelId)}`;
  // Hash fragments are never sent to the server in HTTP requests.
  url.hash = `key=${encodeURIComponent(keyB64)}`;
  return url.toString();
}

export function isValidKeyBase64(keyB64: string): boolean {
  try {
    return base64UrlToBytes(keyB64).byteLength === 32;
  } catch {
    return false;
  }
}
