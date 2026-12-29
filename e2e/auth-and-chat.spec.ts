import { expect, test } from "@playwright/test";

test.describe("Authenticated Convo flow", () => {
  test("registers a user, chats in General, navigates Calls/Channels/Settings", async ({
    page,
  }) => {
    const email = `e2e-${Date.now()}@example.com`;
    await page.goto("/register");
    await expect(page.getByRole("heading", { name: "Create your account" })).toBeVisible();

    await page.locator("#displayName").fill("Jordan Lee");
    await page.locator("#email").fill(email);
    await page.locator("#password").fill("SecurePass!2026");
    await page.getByRole("button", { name: "Sign up" }).click();

    await expect(page).toHaveURL("/");
    await expect(page.getByRole("heading", { name: "Chats" })).toBeVisible();

    // Open General channel & send an encrypted message
    await page.getByText("General").first().click();
    const msgInput = page.getByPlaceholder(/Message as Jordan Lee/i);
    await expect(msgInput).toBeVisible();
    await msgInput.fill("Hello from Playwright E2E!");
    await msgInput.press("Enter");
    await expect(page.getByText("Hello from Playwright E2E!")).toBeVisible();

    // Navigate left rail views
    await page.getByRole("link", { name: "Calls" }).click();
    await expect(page).toHaveURL(/\/calls/);
    await expect(page.getByRole("heading", { name: "Calls" })).toBeVisible();

    await page.getByRole("link", { name: "Channels" }).click();
    await expect(page).toHaveURL(/\/channels/);
    await expect(page.getByRole("heading", { name: "Channels", exact: true })).toBeVisible();

    await page.getByRole("link", { name: "Profile & Settings" }).click();
    await expect(page).toHaveURL(/\/settings/);
    await page.getByRole("button", { name: /Chats/i }).first().click();
    await expect(page.getByText("Theme & Wallpaper")).toBeVisible();
  });
});
