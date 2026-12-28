import { randomUUID } from "node:crypto";
import { expect, test, type Page } from "@playwright/test";
import postgres from "postgres";
import { DEMO, e2eEnv } from "./env";
import { openPage } from "./helpers";

/** Two linked databases, with the settings that only the server can set (`relationLimit`, `systemKey`). */
async function createLinkedDatabases(suffix: string) {
  const sql = postgres(e2eEnv.DATABASE_URL, { max: 1 });
  const [{ workspace_id: ws }] = await sql`
    SELECT m.workspace_id FROM workspace_member m JOIN "user" u ON u.id = m.user_id WHERE u.email = ${DEMO.email}`;
  const [items, groups, link, status] = [randomUUID(), randomUUID(), randomUUID(), randomUUID()];
  const [g1, g2] = [randomUUID(), randomUUID()];
  const statusConfig = {
    systemKey: "test.status",
    options: [
      { id: "open", name: "Open", color: "gray" },
      { id: "dropped", name: "Dropped", color: "red" },
    ],
  };
  const linkConfig = { relationDatabaseId: groups, relationLimit: 1 };
  await sql.begin(async (tx) => {
    for (const [id, title] of [
      [items, `Items ${suffix}`],
      [groups, `Groups ${suffix}`],
    ]) {
      await tx`INSERT INTO page (id, workspace_id, kind, title, position) VALUES (${id}, ${ws}, 'database', ${title}, 'a9')`;
      await tx`INSERT INTO database_property (database_id, name, type, position) VALUES (${id}, 'Name', 'title', 'a0')`;
      await tx`INSERT INTO database_view (database_id, name, type, position) VALUES (${id}, 'Table', 'table', 'a0')`;
    }
    await tx`INSERT INTO database_property (id, database_id, name, type, config, position)
      VALUES (${link}, ${items}, 'Group', 'relation', ${tx.json(linkConfig)}, 'a1'),
             (${status}, ${items}, 'Status', 'status', ${tx.json(statusConfig)}, 'a2')`;
    for (const [id, title, parent, position, properties] of [
      [g1, "Group one", groups, "a0", {}],
      [g2, "Group two", groups, "a1", {}],
      [randomUUID(), "First item", items, "a0", { [link]: [g1] }],
      [randomUUID(), "Second item", items, "a1", {}],
    ] as const)
      await tx`INSERT INTO page (id, workspace_id, parent_id, parent_kind, title, position, properties)
        VALUES (${id}, ${ws}, ${parent}, 'database', ${title}, ${position}, ${tx.json(properties)})`;
  });
  await sql.end();
}

const row = (page: Page, title: string) => page.getByTestId("table-row").filter({ hasText: title });

test("relation limited to one row: filter by a linked page and create a matching row", async ({ page }) => {
  await createLinkedDatabases("A");
  await page.goto("/");
  await openPage(page, "Items A");

  // Picking another page replaces the first one.
  await row(page, "First item").getByTestId("cell-relation").click();
  await page.getByTestId("relation-picker").getByRole("button", { name: "Group two" }).click();
  await page.keyboard.press("Escape");
  await expect(row(page, "First item").getByTestId("cell-relation")).toHaveText("Group two");

  await page.getByTestId("add-filter").click();
  await page.getByRole("dialog").getByRole("button", { name: "Group" }).click();
  await page.getByTestId("relation-picker").getByRole("button", { name: "Group two" }).click();
  await page.keyboard.press("Escape");
  await expect(page.getByTestId("filter-chip")).toContainText("Group: Group two");
  await expect(page.getByTestId("table-row")).toHaveCount(1);

  await page.getByTestId("table-new-row").click();
  await expect(page.getByTestId("table-row")).toHaveCount(2);
  await page.getByTestId("new-row").click();
  await expect(page.getByTestId("table-row")).toHaveCount(3);
  await page.reload();
  await expect(page.getByTestId("table-row")).toHaveCount(3);
  await expect(page.getByTestId("table-row").last().getByTestId("cell-relation")).toHaveText("Group two");
});

test("managed status property: « counts as done » is saved, retype and delete are not offered", async ({ page }) => {
  await createLinkedDatabases("B");
  await page.goto("/");
  await openPage(page, "Items B");
  const header = page.getByTestId("column-header").filter({ hasText: "Status" });
  const openOption = async () => {
    await header.click();
    const option = page.getByTestId("options-editor-item").filter({ hasText: "Dropped" });
    await option.hover();
    await option.getByTestId("option-edit").click();
  };

  await openOption();
  await expect(page.getByTestId("property-managed")).toBeVisible();
  await expect(page.getByTestId("property-type")).toHaveCount(0);
  await expect(page.getByTestId("duplicate-property")).toHaveCount(0);
  await expect(page.getByTestId("delete-property")).toHaveCount(0);

  const done = page.getByTestId("option-done");
  await expect(done).toHaveAttribute("aria-checked", "false");
  const saved = page.waitForResponse((r) => r.request().method() === "POST" && r.ok());
  await done.click();
  await expect(done).toHaveAttribute("aria-checked", "true");
  await saved;
  await page.reload();
  await openOption();
  await expect(page.getByTestId("option-done")).toHaveAttribute("aria-checked", "true");
});
