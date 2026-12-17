import { expect, test } from "@playwright/test";
import { editorContent, newPage, waitEditorSynced } from "./helpers";

test.beforeEach(async ({ page }) => {
  await page.goto("/");
  await expect(page.getByTestId("page-tree")).toBeVisible();
});

test("comment on selected text, list it in the panel, then resolve it", async ({ page }) => {
  await newPage(page, "Commented doc");
  await waitEditorSynced(page);
  await editorContent(page).click();
  await page.keyboard.type("Needs a review");
  await page.keyboard.press("Shift+Home");

  await page.getByRole("button", { name: "Add comment" }).click();
  const composer = page.locator(".bn-thread [contenteditable=true]").first();
  await expect(composer).toBeVisible();
  await composer.click();
  await page.keyboard.type("Please double-check this");
  await page.keyboard.press("Enter");

  await expect(editorContent(page).locator(".bn-thread-mark")).toHaveText("Needs a review");
  await expect(page.getByTestId("comments-count")).toHaveText("1");

  await page.getByTestId("comments-toggle").click();
  const panel = page.getByTestId("comments-panel");
  const thread = panel.getByTestId("comment-thread");
  await expect(thread).toHaveCount(1);
  await expect(thread).toContainText("Please double-check this");
  await expect(thread).toContainText("Needs a review");

  // BlockNote's thread action buttons are icon-only (no accessible name): reaction, resolve, more.
  await thread.hover();
  await thread.getByRole("toolbar").getByRole("button").nth(1).click();
  await expect(panel.getByTestId("comment-thread")).toHaveCount(0);
  await expect(page.getByTestId("comments-count")).toHaveCount(0);
  await panel.getByTestId("comments-filter-resolved").click();
  await expect(panel.getByTestId("comment-thread")).toContainText("Please double-check this");
});

test("page-level comment persists after reload", async ({ page }) => {
  await newPage(page, "Page discussion");
  await waitEditorSynced(page);
  await page.getByTestId("comments-toggle").click();
  const panel = page.getByTestId("comments-panel");
  await panel.getByTestId("page-comment-input").fill("Great page overall");
  await panel.getByTestId("page-comment-input").press("Enter");
  await expect(panel.getByTestId("comment-thread")).toContainText("Great page overall");
  await expect(page.getByTestId("page-comment-input")).toHaveValue("");

  // Let the collab server persist (debounce)
  await page.waitForTimeout(2500);
  await page.reload();
  await waitEditorSynced(page);
  await expect(page.getByTestId("comments-count")).toHaveText("1");
  await page.getByTestId("comments-toggle").click();
  await expect(page.getByTestId("comment-thread")).toContainText("Great page overall");
});
