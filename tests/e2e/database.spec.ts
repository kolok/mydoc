import { expect, test } from "@playwright/test";
import { dragTo, openPage } from "./helpers";

test.beforeEach(async ({ page }) => {
  await page.goto("/");
  await openPage(page, "Projects");
  await expect(page.getByTestId("table-view")).toBeVisible();
});

test("table view: seed rows, edit a cell, add a row", async ({ page }) => {
  await expect(page.getByTestId("table-row")).toHaveCount(4);
  await page.getByTestId("table-new-row").click();
  await expect(page.getByTestId("table-row")).toHaveCount(5);
  const last = page.getByTestId("table-row").last();
  await last.getByTestId("cell-title").click();
  await page.getByTestId("cell-input").fill("New E2E row");
  await page.keyboard.press("Enter");
  await expect(last).toContainText("New E2E row");
  await page.reload();
  await expect(page.getByTestId("table-view")).toContainText("New E2E row");
});

test("select: create an option and assign it", async ({ page }) => {
  const row = page.getByTestId("table-row").filter({ hasText: "Mobile app" });
  await row.getByTestId("cell-multi_select").click();
  await page.getByTestId("option-input").fill("Mobile");
  await page.getByTestId("option-create").click();
  await page.keyboard.press("Escape");
  await expect(row).toContainText("Mobile");
});

test("filter by status", async ({ page }) => {
  await page.getByTestId("add-filter").click();
  await page.getByRole("dialog").getByRole("button", { name: "Status" }).click();
  await page.getByTestId("filter-options").getByText("Done").click();
  await page.keyboard.press("Escape");
  await expect(page.getByTestId("table-row")).toHaveCount(1);
  await expect(page.getByTestId("table-row")).toContainText("Brand guidelines");
  // cleanup: remove filter
  await page.getByTestId("filter-chip").click();
  await page.getByTitle("Remove filter").click();
  await expect(page.getByTestId("table-row")).not.toHaveCount(1);
});

test("add a Checkbox property", async ({ page }) => {
  await page.getByTestId("add-property").click();
  await page.getByTestId("type-checkbox").click();
  await expect(page.getByTestId("column-header").filter({ hasText: "Checkbox" })).toBeVisible();
});

test("Kanban view: drag a card to « Done »", async ({ page }) => {
  await page.getByTestId("view-tab").filter({ hasText: "Kanban" }).click();
  await expect(page.getByTestId("board-view")).toBeVisible();
  const card = page.getByTestId("board-card").filter({ hasText: "Kubernetes migration" });
  const done = page.getByTestId("board-column").filter({ hasText: "Done" }).first();
  await dragTo(page, card, done, { yRatio: 0.8 });
  await expect(done.getByTestId("board-card").filter({ hasText: "Kubernetes migration" })).toBeVisible();
  await page.reload();
  await page.getByTestId("view-tab").filter({ hasText: "Kanban" }).click();
  await expect(
    page
      .getByTestId("board-column")
      .filter({ hasText: "Done" })
      .first()
      .getByTestId("board-card")
      .filter({ hasText: "Kubernetes migration" }),
  ).toBeVisible();
});

test("open a row in side peek with its properties", async ({ page }) => {
  const row = page.getByTestId("table-row").filter({ hasText: "Website redesign" });
  await row.hover();
  await row.getByTestId("open-row").click();
  const peek = page.getByTestId("row-peek");
  await expect(peek).toBeVisible();
  await expect(peek.getByTestId("page-title")).toHaveValue("Website redesign");
  await expect(peek.getByTestId("row-properties")).toContainText("Status");
  await expect(peek.getByTestId("row-properties")).toContainText("In progress");
});

test("calendar and gallery views", async ({ page }) => {
  await page.getByTestId("view-tab").filter({ hasText: "Calendar" }).click();
  await expect(page.getByTestId("calendar-view")).toBeVisible();
  await expect(page.getByTestId("calendar-card").filter({ hasText: "Website redesign" })).toBeVisible();
  await page.getByTestId("add-view").click();
  await page.getByTestId("add-view-gallery").click();
  await expect(page.getByTestId("gallery-view")).toBeVisible();
  await expect(page.getByTestId("gallery-card")).not.toHaveCount(0);
});
