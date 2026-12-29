import { describe, expect, it } from "vitest";
import {
  decryptText,
  deriveKeyBase64FromPassphrase,
  encryptText,
  generateRandomKeyBase64,
  getKeyFingerprint,
  isValidKeyBase64,
} from "@/lib/e2ee";

describe("E2EE Web Crypto utilities", () => {
  it("generates valid 256-bit base64url keys", () => {
    const key = generateRandomKeyBase64();
    expect(isValidKeyBase64(key)).toBe(true);
    expect(isValidKeyBase64("not-a-valid-key")).toBe(false);
    expect(isValidKeyBase64("")).toBe(false);
  });

  it("encrypts and decrypts text roundtrip with AES-256-GCM", async () => {
    const key = generateRandomKeyBase64();
    const plaintext = "Hello Convo! 🔒 End-to-end encrypted.";

    const encrypted = await encryptText(plaintext, key);
    expect(encrypted.alg).toBe("AES-256-GCM");
    expect(encrypted.ciphertext).not.toBe(plaintext);
    expect(encrypted.iv.length).toBeGreaterThan(8);
    expect(encrypted.keyFingerprint).toMatch(/^[0-9A-F]{4}-[0-9A-F]{4}$/);

    const decrypted = await decryptText(encrypted.ciphertext, encrypted.iv, key);
    expect(decrypted).toBe(plaintext);
  });

  it("fails to decrypt with a different key or tampered IV", async () => {
    const keyA = generateRandomKeyBase64();
    const keyB = generateRandomKeyBase64();
    const encrypted = await encryptText("top secret", keyA);

    expect(await decryptText(encrypted.ciphertext, encrypted.iv, keyB)).toBeNull();
    expect(await decryptText(encrypted.ciphertext, "bad-iv", keyA)).toBeNull();
  });

  it("derives deterministic room-scoped keys from passphrases", async () => {
    const key1 = await deriveKeyBase64FromPassphrase("my-secret", "general");
    const key2 = await deriveKeyBase64FromPassphrase("my-secret", "general");
    const otherRoom = await deriveKeyBase64FromPassphrase("my-secret", "tech");

    expect(key1).toBe(key2);
    expect(key1).not.toBe(otherRoom);
    expect(await getKeyFingerprint(key1)).toBe(await getKeyFingerprint(key2));
  });
});
