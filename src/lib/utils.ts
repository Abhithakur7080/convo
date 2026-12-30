import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/** Generate a Google Meet-style 10-letter code (12 chars with hyphens): abc-defg-hij */
export function generateMeetCode(): string {
  const letters = "abcdefghijklmnopqrstuvwxyz";
  const pick = (count: number) =>
    Array.from(
      { length: count },
      () => letters[Math.floor(Math.random() * letters.length)]
    ).join("");
  return `${pick(3)}-${pick(4)}-${pick(3)}`;
}

/** Extract a normalized abc-defg-hij code from raw code or URL. */
export function extractMeetCode(input: string): string | null {
  const match = input.toLowerCase().match(/\b([a-z]{3}-[a-z]{4}-[a-z]{3})\b/);
  return match?.[1] ?? null;
}
