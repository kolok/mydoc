import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { db } from "@/lib/db";
import { databaseProperty, page, user, workspace, workspaceMember } from "@/lib/db/schema";
import type { PropertyConfig, PropertyType } from "@/lib/database-engine";
import {
  createRow,
  deleteProperty,
  duplicateProperty,
  getDatabase,
  updateProperty,
  updateRowProperty,
} from "@/server/actions/databases";
import { createPage, duplicatePage } from "@/server/actions/pages";

const USER = { id: "u1", name: "Ada", email: "ada@example.com" };
vi.mock("next/headers", () => ({ headers: async () => new Headers() }));
vi.mock("@/lib/auth", () => ({ auth: { api: { getSession: async () => ({ user: USER }) } } }));

let databaseId: string;

async function addProp(name: string, type: PropertyType, config: PropertyConfig = {}) {
  const [p] = await db.insert(databaseProperty).values({ databaseId, name, type, config, position: "a5" }).returning();
  return p;
}
const propertiesOf = async (rowId: string) =>
  (await db.select({ properties: page.properties }).from(page).where(eq(page.id, rowId)))[0].properties;

beforeEach(async () => {
  await db.insert(user).values(USER).onConflictDoNothing();
  const [ws] = await db.insert(workspace).values({ name: "Test" }).returning();
  await db.insert(workspaceMember).values({ workspaceId: ws.id, userId: USER.id, role: "editor" });
  databaseId = (await createPage({ workspaceId: ws.id, kind: "database" })).id;
});

describe("row values", () => {
  it("keeps every value when several properties of a row are saved at once", async () => {
    const props = await Promise.all(Array.from({ length: 8 }, (_, i) => addProp(`P${i}`, "text")));
    const row = await createRow(databaseId);
    await Promise.all(props.map((p) => updateRowProperty(row.id, p.id, `value of ${p.name}`)));
    expect(await propertiesOf(row.id)).toEqual(Object.fromEntries(props.map((p) => [p.id, `value of ${p.name}`])));
  });

  it("stores each kind of value as is, including null", async () => {
    const date = await addProp("Date", "date");
    const done = await addProp("Done", "checkbox");
    const row = await createRow(databaseId);
    await updateRowProperty(row.id, date.id, { start: "2026-01-02" });
    await updateRowProperty(row.id, done.id, true);
    expect(await propertiesOf(row.id)).toEqual({ [date.id]: { start: "2026-01-02" }, [done.id]: true });
    await updateRowProperty(row.id, date.id, null);
    expect(await propertiesOf(row.id)).toEqual({ [date.id]: null, [done.id]: true });
  });

  it("validates the values of a new row", async () => {
    const link = await addProp("Link", "relation", { relationLimit: 1 });
    const row = await createRow(databaseId, { properties: { [link.id]: ["a", "b"], unknown: "x" } });
    expect(row.properties).toEqual({ [link.id]: ["a"] });
    await expect(createRow(databaseId, { properties: { [link.id]: { evil: 1 } as never } })).rejects.toThrow();
  });

  it("validates an edited value", async () => {
    const link = await addProp("Link", "relation", { relationLimit: 1 });
    const row = await createRow(databaseId);
    await updateRowProperty(row.id, link.id, ["a", "b"]);
    expect(await propertiesOf(row.id)).toEqual({ [link.id]: ["a"] });
    await expect(updateRowProperty(row.id, link.id, [{ evil: 1 }] as never)).rejects.toThrow();
    expect(await propertiesOf(row.id)).toEqual({ [link.id]: ["a"] });
  });
});

describe("properties managed by a feature", () => {
  const options = [{ id: "done", name: "Done", color: "green" as const, done: true }];

  it("can be renamed, but not retyped, duplicated or deleted", async () => {
    const p = await addProp("Status", "status", { options, systemKey: "test.status" });
    expect((await updateProperty(p.id, { name: "Progress" })).name).toBe("Progress");
    await expect(updateProperty(p.id, { type: "text" })).rejects.toThrow(/managed/);
    await expect(duplicateProperty(p.id)).rejects.toThrow(/managed/);
    await expect(deleteProperty(p.id)).rejects.toThrow(/managed/);
  });

  it("keeps its key and the done options after an edit", async () => {
    const p = await addProp("Status", "status", { options, systemKey: "test.status" });
    const more = [...options, { id: "no", name: "Cancelled", color: "gray" as const, done: true }];
    const updated = await updateProperty(p.id, { config: { options: more, systemKey: "forged" } });
    expect(updated.config).toEqual({ options: more, systemKey: "test.status" });
  });

  it("becomes an ordinary property in a duplicated database", async () => {
    const p = await addProp("Status", "status", { options, systemKey: "test.status" });
    await createRow(databaseId, { properties: { [p.id]: "done" } });
    const copy = await getDatabase((await duplicatePage(databaseId)).id);
    const status = copy.properties.find((x) => x.name === "Status")!;
    expect(status.config).toEqual({ options });
    expect(copy.rows[0].properties).toEqual({ [status.id]: "done" });
    await deleteProperty(status.id);
  });
});
