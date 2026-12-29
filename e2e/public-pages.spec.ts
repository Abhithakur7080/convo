import { expect, test } from "@playwright/test";

test.describe("Public pages & health", () => {
  test("GET /api/health returns healthy", async ({ request }) => {
    const res = await request.get("/api/health");
    expect(res.status()).toBe(200);
    const body = (await res.json()) as { ok: boolean; status: string };
    expect(body.ok).toBe(true);
    expect(body.status).toBe("healthy");
  });

  test("unauthenticated visitors redirect from / to /login", async ({ page }) => {
    await page.goto("/");
    await expect(page).toHaveURL(/\/login/);
    await expect(page.getByRole("heading", { name: "Sign in to Convo" })).toBeVisible();
    await expect(page.getByText("password123")).toHaveCount(0);
  });

  test("Privacy Policy and Terms & Conditions pages load cleanly", async ({ page }) => {
    await page.goto("/privacy");
    await expect(page.getByRole("heading", { name: "Privacy Policy" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Message Privacy & Encryption" })).toBeVisible();

    await page.getByRole("link", { name: "Terms & Conditions" }).first().click();
    await expect(page).toHaveURL(/\/terms/);
    await expect(page.getByRole("heading", { name: "Terms & Conditions" })).toBeVisible();
  });
});
