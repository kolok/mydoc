import { expect, test } from "@playwright/test";
import { editorContent, newPage, waitEditorSynced } from "./helpers";

test("two sessions see each other's edits in real time", async ({ page, browser }) => {
  await page.goto("/");
  await newPage(page, "Doc collaboratif");
  await waitEditorSynced(page);
  const url = page.url();

  const ctx2 = await browser.newContext({
    storageState: "tests/e2e/.auth/demo.json",
    viewport: { width: 1440, height: 900 },
  });
  const page2 = await ctx2.newPage();
  await page2.goto(url);
  await waitEditorSynced(page2);

  await editorContent(page).click();
  await page.keyboard.type("Hello from A");
  await expect(editorContent(page2)).toContainText("Hello from A");

  await editorContent(page2).click();
  await page2.keyboard.press("End");
  await page2.keyboard.press("Enter");
  await page2.keyboard.type("Reply from B");
  await expect(editorContent(page)).toContainText("Reply from B");

  // Presence: the other session shows in the top bar
  await expect(page.getByTestId("collaborators").locator("span")).not.toHaveCount(0);
  await ctx2.close();
});
