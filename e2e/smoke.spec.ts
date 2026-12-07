import { expect, test } from "@playwright/test";

test("opens the Mellow AI workspace and accepts a prompt", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveTitle("Mellow AI");
  await expect(page.getByRole("heading", { name: "What’s on your mind?" })).toBeVisible();
  const composer = page.getByRole("textbox", { name: "Message Mellow AI" });
  await composer.fill("A small test prompt");
  await expect(composer).toHaveValue("A small test prompt");
  await page.getByRole("button", { name: "Settings" }).click();
  await page.getByRole("button", { name: "API connections", exact: true }).click();
  for (const category of ["Chat", "Audio", "Image", "Video", "Search"]) {
    await expect(page.getByRole("textbox", { name: category + " API key" })).toBeVisible();
  }
});
