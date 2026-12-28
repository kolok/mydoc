import { expect, test, type Page } from "@playwright/test";
import postgres from "postgres";
import { e2eEnv } from "./env";
import { waitEditorSynced } from "./helpers";

const database = (page: Page, title: string) =>
  page
    .getByTestId("inline-database")
    .filter({ has: page.locator(`input[aria-label="Database title"][value="${title}"]`) });

test("sprints: enabling the feature opens a page with both databases", async ({ page }) => {
  await page.goto("/");
  await page.getByTestId("sidebar").getByRole("link", { name: "Marketplace" }).click();
  const card = page.getByTestId("feature-sprint");
  await card.getByTestId("feature-enable").click();
  await expect(page.getByTestId("page-title")).toHaveValue("Sprints");
  await waitEditorSynced(page);
  const [tasks, sprints] = [database(page, "Tasks"), database(page, "Sprints")];
  await expect(tasks.getByTestId("sprint-banner")).toHaveText("No current sprint");
  await expect(sprints.getByTestId("sprint-banner")).toHaveText("No current sprint");
  const url = page.url();

  // A new sprint is planned, and its state cannot be edited.
  await sprints.getByTestId("table-new-row").click();
  const state = sprints.getByTestId("table-row").getByTestId("cell-status");
  await expect(state).toHaveText("Planned");
  await state.click();
  await expect(page.getByTestId("option-picker")).toHaveCount(0);
  await sprints.getByTestId("column-header").filter({ hasText: "State" }).click();
  await expect(page.getByTestId("property-managed")).toBeVisible();
  await expect(page.getByTestId("options-editor-item")).toHaveCount(0);
  await page.keyboard.press("Escape");

  // Changing the current sprint is not in the interface yet: set it in the database.
  const sql = postgres(e2eEnv.DATABASE_URL, { max: 1 });
  await sql`
    UPDATE page SET title = 'Sprint 1', properties = page.properties || jsonb_build_object(p.id::text, 'current')
    FROM database_property p
    WHERE p.database_id = page.parent_id AND p.config->>'systemKey' = 'sprint.sprints.state'`;
  await sql.end();
  await page.reload();
  await expect(tasks.getByTestId("sprint-banner")).toHaveText("Current sprintSprint 1");

  // A task created on the board joins the current sprint.
  await expect(tasks.getByTestId("board-card")).toHaveCount(0);
  await tasks.getByTestId("board-column").filter({ hasText: "To do" }).getByTestId("board-new").click();
  await expect(tasks.getByTestId("board-card")).toHaveCount(1);
  await page.reload();
  await expect(tasks.getByTestId("board-card")).toHaveCount(1);

  // Once disabled, the content stays but the banner goes away.
  await page.getByTestId("sidebar").getByRole("link", { name: "Marketplace" }).click();
  await card.getByTestId("feature-disable").click();
  await expect(card.getByTestId("feature-enabled")).toHaveCount(0);
  await page.goto(url);
  await expect(tasks.getByTestId("board-card")).toHaveCount(1);
  await expect(page.getByTestId("sprint-banner")).toHaveCount(0);
});
