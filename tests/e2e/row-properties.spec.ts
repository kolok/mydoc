import { expect, type Page, test } from "@playwright/test";
import { dragTo, openPage } from "./helpers";

/** Opens the "Website redesign" row of the Projects database in side peek. */
async function openRow(page: Page) {
  await page.goto("/");
  await openPage(page, "Projects");
  const row = page.getByTestId("table-row").filter({ hasText: "Website redesign" });
  await row.hover();
  await row.getByTestId("open-row").click();
  const panel = page.getByTestId("row-peek").getByTestId("row-properties");
  await expect(panel).toBeVisible();
  return panel;
}

async function addProperty(page: Page, panel: ReturnType<Page["getByTestId"]>, name: string, type: string) {
  await panel.getByTestId("row-add-property").click();
  await page.getByTestId("new-property-name").fill(name);
  await page.getByTestId(`type-${type}`).click();
  const prop = panel.getByTestId("row-property").filter({ hasText: name });
  await expect(prop).toBeVisible();
  return prop;
}

test("page properties: name on add, rename, change type, number format, duplicate, delete", async ({ page }) => {
  const panel = await openRow(page);
  const prop = await addProperty(page, panel, "Effort", "text");

  // Rename + change type to Number + format.
  await prop.getByTestId("row-property-name").click();
  const menu = page.getByTestId("row-property-menu");
  await menu.getByTestId("property-name-input").fill("Estimate");
  await menu.getByTestId("property-name-input").press("Enter");
  await menu.getByTestId("property-type").click();
  await menu.getByTestId("type-number").click();
  await menu.getByTestId("number-format").selectOption("euro");
  await page.keyboard.press("Escape");
  const estimate = panel.getByTestId("row-property").filter({ hasText: "Estimate" });
  await expect(estimate).toBeVisible();
  await expect(
    page.getByTestId("table-view").getByTestId("column-header").filter({ hasText: "Estimate" }),
  ).toBeVisible();

  // Duplicate.
  await estimate.getByTestId("row-property-name").click();
  await page.getByTestId("row-property-menu").getByTestId("duplicate-property").click();
  const copy = panel.getByTestId("row-property").filter({ hasText: "Estimate (copy)" });
  await expect(copy).toBeVisible();
  // The closing menu stays on the page during its animation.
  await expect(menu).toHaveCount(0);

  // Delete: cancel first, then confirm.
  await copy.getByTestId("row-property-name").click();
  await page.getByTestId("row-property-menu").getByTestId("delete-property").click();
  const dialog = page.getByTestId("delete-property-dialog");
  await expect(dialog).toContainText("Estimate (copy)");
  await dialog.getByRole("button", { name: "Cancel" }).click();
  await expect(copy).toBeVisible();
  await copy.getByTestId("row-property-name").click();
  await page.getByTestId("row-property-menu").getByTestId("delete-property").click();
  await page.getByTestId("confirm-delete-property").click();
  await expect(copy).toHaveCount(0);
  await expect(estimate).toBeVisible();
});

test("page properties: edit select options (add, rename, reorder)", async ({ page }) => {
  const panel = await openRow(page);
  const prop = await addProperty(page, panel, "Priority", "select");
  await prop.getByTestId("row-property-name").click();
  const menu = page.getByTestId("row-property-menu");
  const add = menu.getByTestId("option-add-input");
  for (const name of ["High", "Low"]) {
    await add.fill(name);
    await add.press("Enter");
  }
  const items = menu.getByTestId("options-editor-item");
  await expect(items).toHaveText(["High", "Low"]);

  // Rename "Low" → "Medium".
  await items.nth(1).hover();
  await items.nth(1).getByTestId("option-edit").click();
  await page.getByTestId("option-name-input").fill("Medium");
  await page.getByTestId("option-name-input").press("Enter");
  await add.click(); // closes the option editor, keeps the property menu open
  await expect(items).toHaveText(["High", "Medium"]);

  // Reorder: drag "Medium" above "High".
  await dragTo(page, items.nth(1).getByTestId("option-drag-handle"), items.nth(0), { yRatio: 0.2 });
  await expect(items).toHaveText(["Medium", "High"]);
  await page.keyboard.press("Escape");

  // The value picker uses the same order.
  await prop.getByTestId("cell-select").click();
  await expect(page.getByTestId("option-item")).toHaveText(["Medium", "High"]);
});

test("page properties: reorder by drag and drop and toggle visibility in views", async ({ page }) => {
  const panel = await openRow(page);
  await addProperty(page, panel, "Alpha", "text");
  const omega = await addProperty(page, panel, "Omega", "text");

  // Drag "Omega" above "Alpha".
  const alpha = panel.getByTestId("row-property").filter({ hasText: "Alpha" });
  await omega.hover();
  await dragTo(page, omega.getByTestId("row-property-handle"), alpha, { yRatio: 0.2 });
  const names = panel.getByTestId("row-property-name");
  const order = async () => (await names.allTextContents()).filter((n) => n === "Alpha" || n === "Omega");
  await expect.poll(order).toEqual(["Omega", "Alpha"]);
  await openRow(page); // reload from the server
  await expect.poll(order).toEqual(["Omega", "Alpha"]);

  // Hide "Alpha" in the Table view, then show it again.
  const header = page.getByTestId("table-view").getByTestId("column-header").filter({ hasText: "Alpha" });
  await expect(header).toBeVisible();
  await alpha.getByTestId("row-property-name").click();
  const toggle = page
    .getByTestId("row-property-menu")
    .getByTestId("property-view-visibility")
    .filter({ hasText: "Table" })
    .first();
  await toggle.click();
  await expect(toggle).toHaveAttribute("data-hidden", "true");
  await expect(header).toHaveCount(0);
  await toggle.click();
  await expect(toggle).toHaveAttribute("data-hidden", "false");
  await expect(header).toBeVisible();
});
