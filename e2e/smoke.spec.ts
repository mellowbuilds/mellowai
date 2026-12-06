import { expect, test } from "@playwright/test";

test("opens the Mellow AI workspace and accepts a prompt", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveTitle("Mellow AI");
  await expect(page.getByRole("heading", { name: "What’s on your mind?" })).toBeVisible();
  const composer = page.getByRole("textbox", { name: "Message Mellow AI" });
  await composer.fill("A small test prompt");
  await expect(composer).toHaveValue("A small test prompt");
});
