import { expect, test } from "@playwright/test";
import { AGENT } from "./env";

test("connexion via ProConnect (fournisseur OIDC simulé)", async ({ page }) => {
  await page.goto("/login");
  await page.getByRole("button", { name: /S'identifier avec ProConnect/ }).click();
  // Le mock redirige directement vers le callback ; on arrive dans l'app.
  await expect(page.getByTestId("sidebar")).toBeVisible({ timeout: 20_000 });
  await page.getByTestId("workspace-switcher").click();
  await expect(page.getByText(AGENT.email)).toBeVisible();
  await expect(page.getByTestId("workspace-switcher")).toContainText("Espace de Marie");
});
