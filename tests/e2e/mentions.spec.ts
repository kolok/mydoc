import { expect, test } from "@playwright/test";
import { editorContent, newPage, waitEditorSynced } from "./helpers";

test.beforeEach(async ({ page }) => {
  await page.goto("/");
  await expect(page.getByTestId("page-tree")).toBeVisible();
});

test("@ menu lists people and pages in sections, and inserts both mention kinds", async ({ page }) => {
  await newPage(page, "Mentions doc");
  await waitEditorSynced(page);
  await editorContent(page).click();

  await page.keyboard.type("@");
  const menu = page.locator("#bn-suggestion-menu");
  await expect(menu.locator(".bn-suggestion-menu-label")).toHaveText(["People", "Pages"]);
  await expect(menu.getByRole("option", { name: /Camille Demo/ })).toBeVisible();
  await expect(menu.getByRole("option", { name: /Meeting notes/ })).toBeVisible();

  // Filtering by a person's name hides the Pages section
  await page.keyboard.type("cami");
  await expect(menu.locator(".bn-suggestion-menu-label")).toHaveText(["People"]);
  await menu.getByRole("option", { name: /Camille Demo/ }).click();
  await expect(editorContent(page).getByTestId("user-mention")).toHaveText("@Camille Demo");

  await page.keyboard.type("@meeting");
  await expect(menu.locator(".bn-suggestion-menu-label")).toHaveText(["Pages"]);
  await menu.getByRole("option", { name: /Meeting notes/ }).click();
  await expect(editorContent(page).getByTestId("mention")).toContainText("Meeting notes");
});
