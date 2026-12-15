import { expect, test } from "@playwright/test";
import { AGENT } from "./env";

test("sign in via ProConnect (mock OIDC provider)", async ({ page }) => {
  await page.goto("/login");
  await page.getByRole("button", { name: /Sign in with ProConnect/ }).click();
  // The mock redirects straight to the callback; we land in the app.
  await expect(page.getByTestId("sidebar")).toBeVisible({ timeout: 20_000 });
  await page.getByTestId("workspace-switcher").click();
  await expect(page.getByText(AGENT.email)).toBeVisible();
  await expect(page.getByTestId("workspace-switcher")).toContainText("Marie's workspace");
});
