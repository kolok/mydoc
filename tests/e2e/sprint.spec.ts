import { expect, test, type Locator, type Page } from "@playwright/test";
import { editorContent, newPage, waitEditorSynced } from "./helpers";

const database = (page: Page, title: string) =>
  page
    .getByTestId("inline-database")
    .filter({ has: page.locator(`input[aria-label="Database title"][value="${title}"]`) });

async function addRow(page: Page, table: Locator, title: string) {
  const count = await table.getByTestId("table-row").count();
  await table.getByTestId("table-new-row").click();
  await expect(table.getByTestId("table-row")).toHaveCount(count + 1);
  await table.getByTestId("table-row").last().getByTestId("cell-title").click();
  await page.getByTestId("cell-input").fill(title);
  await page.keyboard.press("Enter");
  await expect(table.getByTestId("table-row").filter({ hasText: title })).toHaveCount(1);
}

test("sprints: enable, plan, change the current sprint and carry unfinished tasks over", async ({ page }) => {
  await page.goto("/");
  await page.getByTestId("sidebar").getByRole("link", { name: "Marketplace" }).click();
  const card = page.getByTestId("feature-sprint");
  await card.getByTestId("feature-enable").click();
  await expect(page.getByTestId("page-title")).toHaveValue("Sprints");
  await waitEditorSynced(page);
  const [tasks, sprints] = [database(page, "Tasks"), database(page, "Sprints")];
  await expect(tasks.getByTestId("sprint-banner")).toContainText("No current sprint");
  await expect(sprints.getByTestId("sprint-banner")).toContainText("No current sprint");
  const url = page.url();

  // A new sprint is planned, and the options of its state cannot be edited.
  await addRow(page, sprints, "Sprint 1");
  await addRow(page, sprints, "Sprint 2");
  const stateOf = (title: string) =>
    sprints.getByTestId("table-row").filter({ hasText: title }).getByTestId("cell-status");
  await expect(stateOf("Sprint 1")).toHaveText("Planned");
  await sprints.getByTestId("column-header").filter({ hasText: "State" }).click();
  await expect(page.getByTestId("property-managed")).toBeVisible();
  await expect(page.getByTestId("options-editor-item")).toHaveCount(0);
  await page.keyboard.press("Escape");

  // Start the first sprint.
  const dialog = page.getByTestId("change-sprint-dialog");
  await tasks.getByTestId("change-sprint").click();
  await dialog.getByRole("radio", { name: "Sprint 1" }).click();
  await expect(dialog.getByTestId("sprint-preview")).toContainText("No task is moved.");
  await dialog.getByTestId("confirm-sprint").click();
  await expect(dialog).toHaveCount(0);
  await expect(tasks.getByTestId("sprint-banner")).toContainText("Sprint 1");
  await expect(stateOf("Sprint 1")).toHaveText("Current");

  // Tasks created on the board join it: one to do, one done.
  const column = (name: string) => tasks.getByTestId("board-column").filter({ hasText: name });
  await column("To do").getByTestId("board-new").click();
  await expect(column("To do").getByTestId("board-card")).toHaveCount(1);
  await column("Done").getByTestId("board-new").click();
  await expect(column("Done").getByTestId("board-card")).toHaveCount(1);

  // The current sprint cannot be removed, and the reason is displayed.
  const sprint1 = sprints.getByTestId("table-row").filter({ hasText: "Sprint 1" });
  await sprint1.hover();
  await sprint1.getByRole("checkbox").click();
  await sprints.getByTestId("selection-bar").getByRole("button", { name: "Delete" }).click();
  await expect(page.getByText("“Sprint 1” is the current sprint. Choose another one first.")).toBeVisible();
  await expect(sprint1).toHaveCount(1);

  // Next sprint: only the unfinished task follows.
  await sprints.getByTestId("change-sprint").click();
  await expect(dialog.getByTestId("sprint-preview")).toHaveText(
    "1 unfinished task will move to Sprint 2. 1 done task will stay in Sprint 1. Sprint 1 will be closed.",
  );
  await dialog.getByTestId("confirm-sprint").click();
  await expect(sprints.getByTestId("sprint-banner")).toContainText("Sprint 2");
  await expect(stateOf("Sprint 1")).toHaveText("Closed");
  await expect(stateOf("Sprint 2")).toHaveText("Current");
  await expect(tasks.getByTestId("board-card")).toHaveCount(1);
  await expect(column("To do").getByTestId("board-card")).toContainText("Sprint 2");
  await page.reload();
  await expect(tasks.getByTestId("board-card")).toHaveCount(1);

  // A second board, inside another page: it has its own sprints.
  const slashOption = page.getByRole("option", { name: /^Sprint board/ });
  await newPage(page, "Mobile team");
  await waitEditorSynced(page);
  await editorContent(page).click();
  await page.keyboard.type("/sprint");
  await slashOption.click();
  await expect(page.getByTestId("inline-database")).toHaveCount(2);
  await expect(tasks.getByTestId("sprint-banner")).toContainText("No current sprint");
  await expect(sprints.getByTestId("table-row")).toHaveCount(0);
  await expect(page.getByTestId("inline-database").first().getByLabel("Database title")).toHaveValue("Tasks");
  await page.reload();
  await expect(page.getByTestId("inline-database")).toHaveCount(2);

  // A third one, from the marketplace. The first board did not change.
  await page.getByTestId("sidebar").getByRole("link", { name: "Marketplace" }).click();
  await expect(card.getByTestId("feature-add-page")).toBeVisible();
  await card.getByTestId("feature-add-page").click();
  await expect(page.getByTestId("page-title")).toHaveValue("Sprints 3");
  await expect(tasks.getByTestId("sprint-banner")).toContainText("No current sprint");
  await page.goto(url);
  await expect(tasks.getByTestId("sprint-banner")).toContainText("Sprint 2");

  // Once disabled, the content stays but the banner goes away.
  await page.getByTestId("sidebar").getByRole("link", { name: "Marketplace" }).click();
  await card.getByTestId("feature-disable").click();
  await expect(card.getByTestId("feature-enabled")).toHaveCount(0);
  await page.goto(url);
  await expect(tasks.getByTestId("board-card")).toHaveCount(1);
  await expect(page.getByTestId("sprint-banner")).toHaveCount(0);
  await stateOf("Sprint 1").click();
  await expect(page.getByTestId("sprint-state-menu")).toHaveCount(0);

  // Nor is the command offered any more.
  await newPage(page, "Without sprints");
  await waitEditorSynced(page);
  await editorContent(page).click();
  await page.keyboard.type("/");
  await expect(page.getByRole("option", { name: /^Embedded database/ })).toBeVisible();
  await expect(slashOption).toHaveCount(0);
});

/** Opens a new board, so that the test does not depend on the sprints of the others. */
async function newBoard(page: Page) {
  const openCard = async () => {
    await page.goto("/");
    await page.getByTestId("sidebar").getByRole("link", { name: "Marketplace" }).click();
    const card = page.getByTestId("feature-sprint");
    await expect(card).toBeVisible();
    return card;
  };
  let card = await openCard();
  if (await card.getByTestId("feature-enable").isVisible()) {
    await card.getByTestId("feature-enable").click();
    await expect(page.getByTestId("page-title")).toHaveValue("Sprints");
    card = await openCard();
  }
  await card.getByTestId("feature-add-page").click();
  await expect(page.getByTestId("page-title")).toHaveValue(/^Sprints \d+$/);
  await waitEditorSynced(page);
}

test("sprints: the announced effect is right when someone else has just changed the sprint", async ({ page }) => {
  await newBoard(page);
  await addRow(page, database(page, "Sprints"), "Alpha");

  // Another tab starts a sprint that this one has not loaded.
  const other = await page.context().newPage();
  await other.goto(page.url());
  await waitEditorSynced(other);
  await addRow(other, database(other, "Sprints"), "Beta");
  await database(other, "Tasks").getByTestId("change-sprint").click();
  await other.getByRole("radio", { name: "Beta" }).click();
  await other.getByTestId("confirm-sprint").click();
  await expect(database(other, "Tasks").getByTestId("sprint-banner")).toContainText("Beta");
  const toDo = database(other, "Tasks").getByTestId("board-column").filter({ hasText: "To do" });
  await toDo.getByTestId("board-new").click();
  await expect(toDo.getByTestId("board-card")).toHaveCount(1);

  await database(page, "Tasks").getByTestId("change-sprint").click();
  await expect(page.getByTestId("sprint-preview")).toHaveText(
    "1 unfinished task will move to Alpha. Beta will be closed.",
  );
  await other.close();
});

test("sprints: a task restored after its sprint went to the trash is back in the backlog", async ({ page }) => {
  await newBoard(page);
  const [tasks, sprints] = [database(page, "Tasks"), database(page, "Sprints")];
  await addRow(page, sprints, "Ended");
  await addRow(page, sprints, "Next");
  const dialog = page.getByTestId("change-sprint-dialog");
  const start = async (title: string) => {
    await tasks.getByTestId("change-sprint").click();
    await dialog.getByRole("radio", { name: title }).click();
    await dialog.getByTestId("confirm-sprint").click();
    await expect(tasks.getByTestId("sprint-banner")).toContainText(title);
  };
  const remove = async (table: Locator, title: string) => {
    const row = table.getByTestId("table-row").filter({ hasText: title });
    await row.hover();
    await row.getByRole("checkbox").click();
    await table.getByTestId("selection-bar").getByRole("button", { name: "Delete" }).click();
    await expect(row).toHaveCount(0);
  };

  // A task of the current sprint, thrown away before the sprint itself.
  await start("Ended");
  const toDo = tasks.getByTestId("board-column").filter({ hasText: "To do" });
  await toDo.getByTestId("board-new").click();
  await expect(toDo.getByTestId("board-card")).toHaveCount(1);
  await tasks.getByTestId("view-tab").filter({ hasText: "All tasks" }).click();
  // Right after the change of view, the editor may take the first click to select the block.
  await expect(async () => {
    await tasks.getByTestId("table-row").getByTestId("cell-title").click();
    await expect(page.getByTestId("cell-input")).toBeVisible({ timeout: 1000 });
  }).toPass({ timeout: 15_000 });
  await page.getByTestId("cell-input").fill("Thrown away");
  await page.keyboard.press("Enter");
  await remove(tasks, "Thrown away");
  await start("Next");
  await remove(sprints, "Ended");

  await tasks.getByTestId("view-tab").filter({ hasText: "Backlog" }).click();
  await expect(tasks.getByTestId("table-row")).toHaveCount(0);
  await page.getByTestId("trash-button").click();
  await page.getByTestId("trash-item").filter({ hasText: "Thrown away" }).getByTestId("trash-restore").click();
  await expect(tasks.getByTestId("table-row").filter({ hasText: "Thrown away" })).toHaveCount(1);
});

test("sprints: set the state of a sprint from its cell", async ({ page }) => {
  await newBoard(page);
  const [tasks, sprints] = [database(page, "Tasks"), database(page, "Sprints")];
  await addRow(page, sprints, "First");
  await addRow(page, sprints, "Second");
  const stateOf = (title: string) =>
    sprints.getByTestId("table-row").filter({ hasText: title }).getByTestId("cell-status");
  const menu = page.getByTestId("sprint-state-menu");
  const setState = async (title: string, state: string) => {
    await stateOf(title).click();
    await menu.getByRole("button", { name: state }).click();
    await expect(menu).toHaveCount(0);
  };

  await setState("First", "Closed");
  await expect(stateOf("First")).toHaveText("Closed");
  await setState("First", "Planned");
  await expect(stateOf("First")).toHaveText("Planned");

  // « Current » asks for a confirmation, with this sprint already chosen.
  const dialog = page.getByTestId("change-sprint-dialog");
  await setState("Second", "Current");
  await expect(dialog.getByRole("radio", { name: "Second" })).toBeChecked();
  await dialog.getByTestId("confirm-sprint").click();
  await expect(dialog).toHaveCount(0);
  await expect(stateOf("Second")).toHaveText("Current");
  await expect(tasks.getByTestId("sprint-banner")).toContainText("Second");

  // It cannot be closed while a task is unfinished, but it can go back to « Planned ».
  const toDo = tasks.getByTestId("board-column").filter({ hasText: "To do" });
  await toDo.getByTestId("board-new").click();
  await expect(toDo.getByTestId("board-card")).toHaveCount(1);
  await setState("Second", "Closed");
  await expect(page.getByText("“Second” still has 1 unfinished task.")).toBeVisible();
  await expect(stateOf("Second")).toHaveText("Current");
  await setState("Second", "Planned");
  await expect(stateOf("Second")).toHaveText("Planned");
  await expect(tasks.getByTestId("sprint-banner")).toContainText("No current sprint");
});
