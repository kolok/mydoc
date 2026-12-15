import { expect, test } from "@playwright/test";
import { createVia, dragTo, editorContent, newPage, openPage, waitEditorSynced } from "./helpers";

test.beforeEach(async ({ page }) => {
  await page.goto("/");
  await expect(page.getByTestId("page-tree")).toBeVisible();
});

test("create a page, write content, find it after reload", async ({ page }) => {
  await newPage(page, "E2E report");
  await waitEditorSynced(page);
  const editor = editorContent(page);
  await editor.click();
  await page.keyboard.type("First persistent paragraph");
  await page.keyboard.press("Enter");
  await page.keyboard.type("# A heading");
  await expect(page.getByRole("heading", { name: "A heading" })).toBeVisible();
  // Let collab server persist (debounce)
  await page.waitForTimeout(2500);
  await page.reload();
  await waitEditorSynced(page);
  await expect(editorContent(page)).toContainText("First persistent paragraph");
  await expect(page.getByTestId("page-title")).toHaveValue("E2E report");
  await expect(page.getByTestId("breadcrumb")).toContainText("E2E report");
});

test("slash menu: insert a sub-page", async ({ page }) => {
  await newPage(page, "Parent slash");
  await waitEditorSynced(page);
  await editorContent(page).click();
  await page.keyboard.type("/page");
  await page.getByRole("option", { name: /^Page/ }).first().click();
  await expect(page.getByTestId("page-link-block")).toBeVisible();
  await page.getByTestId("page-link-block").click();
  await expect(page.getByTestId("breadcrumb")).toContainText("Parent slash");
});

test("sub-page from sidebar then drag-and-drop move", async ({ page }) => {
  await newPage(page, "Folder A");
  const parent = page.getByTestId("tree-item").filter({ hasText: "Folder A" }).first();
  await parent.hover();
  await createVia(page, parent.getByTestId("tree-item-add"));
  await page.getByTestId("page-title").fill("Child A1");
  await page.getByTestId("page-title").blur();
  await expect(page.getByTestId("breadcrumb")).toContainText("Folder A");

  await newPage(page, "Page to move");
  const src = page.getByTestId("tree-item").filter({ hasText: "Page to move" }).first();
  const target = page.getByTestId("tree-item").filter({ hasText: "Folder A" }).first();
  await dragTo(page, src, target, { yRatio: 0.5 });
  await page.getByTestId("page-title").click();
  await expect(page.getByTestId("breadcrumb")).toContainText("Folder A", { timeout: 10_000 });
});

test("⌘K full-text search", async ({ page }) => {
  await page.keyboard.press("ControlOrMeta+k");
  await page.getByTestId("search-input").fill("Kubernetes");
  await expect(page.getByTestId("search-result").first()).toContainText("Kubernetes migration");
  await page.getByTestId("search-result").first().click();
  await expect(page.getByTestId("page-title")).toHaveValue("Kubernetes migration");
});

test("trash: delete then restore", async ({ page }) => {
  await newPage(page, "Ephemeral page");
  const item = page.getByTestId("tree-item").filter({ hasText: "Ephemeral page" }).first();
  await item.hover();
  await item.getByRole("button", { name: "Actions" }).click();
  await page.getByTestId("menu-delete").click();
  await expect(page.getByTestId("page-tree")).not.toContainText("Ephemeral page");
  await expect(page.getByTestId("archived-banner")).toBeVisible();

  await page.getByTestId("trash-button").click();
  const trashItem = page.getByTestId("trash-item").filter({ hasText: "Ephemeral page" });
  await expect(trashItem).toBeVisible();
  await trashItem.getByTestId("trash-restore").click();
  await expect(page.getByTestId("page-tree")).toContainText("Ephemeral page");
});

test("favorites", async ({ page }) => {
  await openPage(page, "Meeting notes");
  await page.getByTestId("favorite-toggle").click();
  await expect(page.getByTestId("favorites")).toContainText("Meeting notes");
});
