import { expect, test } from "@playwright/test";

test("marketplace: an owner enables a feature, disables it, and finds its pages again", async ({ page }) => {
  await page.goto("/");
  const entry = page.getByTestId("sidebar").getByRole("link", { name: "Marketplace" });
  const tree = page.getByTestId("page-tree");
  const card = page.getByTestId("feature-example");
  await entry.click();
  await expect(card).toContainText("Includes: Checklist database");
  await expect(tree).not.toContainText("Example checklist");

  // Enabling creates the database and opens it.
  await card.getByTestId("feature-enable").click();
  await expect(page.getByTestId("page-title")).toHaveValue("Example checklist");
  await expect(tree).toContainText("Example checklist");
  const url = page.url();

  // Disabling keeps it.
  await entry.click();
  await expect(card.getByTestId("feature-enabled")).toBeVisible();
  await card.getByTestId("feature-disable").click();
  await expect(card.getByTestId("feature-enabled")).toHaveCount(0);
  await expect(tree).toContainText("Example checklist");

  await page.reload();
  await card.getByTestId("feature-enable").click();
  await expect(page).toHaveURL(url);
  await expect(tree.getByText("Example checklist")).toHaveCount(1);

  // From the trash, the card offers to restore the page.
  const row = tree.getByTestId("tree-item").filter({ hasText: "Example checklist" });
  await row.hover();
  await row.getByRole("button", { name: "Actions" }).click();
  await page.getByTestId("menu-delete").click();
  await expect(tree).not.toContainText("Example checklist");
  await entry.click();
  await expect(card).toContainText("Its page is in the trash.");
  await card.getByTestId("feature-restore").click();
  await expect(card.getByRole("link", { name: "Open" })).toBeVisible();
  await expect(tree).toContainText("Example checklist");
});
