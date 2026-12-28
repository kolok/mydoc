import { expect, test as setup } from "@playwright/test";
import { DEMO } from "./env";

setup("sign in demo account", async ({ page }) => {
  await page.goto("/login");
  await page.getByLabel("Email").fill(DEMO.email);
  await page.getByLabel("Password").fill(DEMO.password);
  await page.getByRole("button", { name: "Continue" }).click();
  // First visit: the development server compiles the whole app.
  await expect(page.getByTestId("sidebar")).toBeVisible({ timeout: 45_000 });
  await page.context().storageState({ path: "tests/e2e/.auth/demo.json" });
});
