import { expect, test as setup } from "@playwright/test";
import { DEMO } from "./env";

setup("connexion du compte de démonstration", async ({ page }) => {
  await page.goto("/login");
  await page.getByLabel("Email").fill(DEMO.email);
  await page.getByLabel("Mot de passe").fill(DEMO.password);
  await page.getByRole("button", { name: "Continuer" }).click();
  await expect(page.getByTestId("sidebar")).toBeVisible();
  await page.context().storageState({ path: "tests/e2e/.auth/demo.json" });
});
