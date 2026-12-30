import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it, vi } from "vitest";
import * as Y from "yjs";
import { applyView, prefillFromFilters } from "@/lib/database-engine";
import { db } from "@/lib/db";
import { page, pageDoc, user, workspace, workspaceMember } from "@/lib/db/schema";
import { FRAGMENT_NAME } from "@/lib/collab/plaintext";
import { patchProperties } from "@/server/row-properties";
import {
  createRow,
  deleteProperty,
  duplicateProperty,
  getDatabase,
  updateProperty,
  updateRowProperty,
} from "@/server/actions/databases";
import { disableFeature, enableFeature } from "@/server/actions/features";
import { createPage, duplicatePage, movePage } from "@/server/actions/pages";
import { sprint } from "..";
import { CURRENT_SPRINT, KEYS, STATE } from "../keys";

const USER = { id: "u3", name: "Joan", email: "joan@example.com" };
vi.mock("next/headers", () => ({ headers: async () => new Headers() }));
vi.mock("@/lib/auth", () => ({ auth: { api: { getSession: async () => ({ user: USER }) } } }));
vi.mock("@/marketplace/registry.server", async () => ({ features: [(await import("..")).sprint] }));

let workspaceId: string;
let homeId: string;
let tasksId: string;
let sprintsId: string;

const prop = (d: Awaited<ReturnType<typeof getDatabase>>, key: string) =>
  d.properties.find((p) => p.config.systemKey === key)!;
async function setState(rowId: string, state: string) {
  const { id } = prop(await getDatabase(sprintsId), KEYS.sprintState);
  await db
    .update(page)
    .set({ properties: patchProperties({ [id]: state }) })
    .where(eq(page.id, rowId));
}

beforeEach(async () => {
  await db.insert(user).values(USER).onConflictDoNothing();
  const [ws] = await db.insert(workspace).values({ name: "Test" }).returning();
  workspaceId = ws.id;
  await db.insert(workspaceMember).values({ workspaceId, userId: USER.id, role: "owner" });
  homeId = (await enableFeature(workspaceId, "sprint")).id;
  const children = await db.select().from(page).where(eq(page.parentId, homeId)).orderBy(page.position);
  expect(children.map((c) => c.title)).toEqual(["Tasks", "Sprints"]);
  [tasksId, sprintsId] = children.map((c) => c.id);
});

describe("installation", () => {
  it("creates a page that embeds the two linked databases", async () => {
    const [stored] = await db.select().from(pageDoc).where(eq(pageDoc.pageId, homeId));
    const doc = new Y.Doc();
    Y.applyUpdate(doc, stored.state);
    const content = doc.getXmlFragment(FRAGMENT_NAME).toString().toLowerCase();
    expect(content.match(/<database /g)).toHaveLength(2);
    expect(content.indexOf(tasksId)).toBeGreaterThan(0);
    expect(content.indexOf(sprintsId)).toBeGreaterThan(content.indexOf(tasksId));

    const tasks = await getDatabase(tasksId);
    expect(tasks.properties.map((p) => p.name)).toEqual(["Name", "Status", "Sprint", "Assignee"]);
    expect(prop(tasks, KEYS.taskSprint).config).toMatchObject({ relationDatabaseId: sprintsId, relationLimit: 1 });
    expect(tasks.views.map((v) => v.name)).toEqual(["Current sprint", "Backlog", "All tasks"]);
    const sprints = await getDatabase(sprintsId);
    expect(sprints.properties.map((p) => p.name)).toEqual(["Name", "State", "Start date", "End date"]);
    expect(sprints.views.map((v) => v.name)).toEqual(["All sprints"]);
  });

  it("opens the same page when enabled again", async () => {
    await disableFeature(workspaceId, sprint.manifest.key);
    expect((await getDatabase(tasksId)).feature).toBeNull();
    expect(await enableFeature(workspaceId, "sprint")).toEqual({ id: homeId, archived: false });
    expect((await getDatabase(tasksId)).feature).toBe("sprint");
  });
});

describe("sprint state", () => {
  it("is « Planned » for any new sprint, however it is created", async () => {
    const { id } = prop(await getDatabase(sprintsId), KEYS.sprintState);
    const created = await createRow(sprintsId, { title: "Sprint 1", properties: { [id]: STATE.current } });
    expect(created.properties).toEqual({ [id]: STATE.planned });
    const asPage = await createPage({ workspaceId, parentId: sprintsId });
    expect(asPage.properties).toEqual({ [id]: STATE.planned });
    await setState(created.id, STATE.current);
    expect((await duplicatePage(created.id)).properties).toEqual({ [id]: STATE.planned });
  });

  it("cannot be written or removed by hand", async () => {
    const state = prop(await getDatabase(sprintsId), KEYS.sprintState);
    expect(state.readOnly).toBe(true);
    const row = await createRow(sprintsId);
    await expect(updateRowProperty(row.id, state.id, STATE.current)).rejects.toThrow(/managed/);
    await expect(deleteProperty(state.id)).rejects.toThrow(/managed/);
    await expect(duplicateProperty(state.id)).rejects.toThrow(/managed/);
    await expect(updateProperty(state.id, { type: "select" })).rejects.toThrow(/managed/);
    await expect(updateProperty(state.id, { config: { options: [] } })).rejects.toThrow(/managed/);
    expect(prop(await getDatabase(sprintsId), KEYS.sprintState)).toEqual(state);
  });

  it("is « Planned » for a page moved into the database, but kept when a sprint is reordered", async () => {
    const { id } = prop(await getDatabase(sprintsId), KEYS.sprintState);
    const stateOf = async (rowId: string) =>
      (await getDatabase(sprintsId)).rows.find((r) => r.id === rowId)?.properties[id];
    const loose = await createPage({ workspaceId, title: "Sprint 1" });
    await movePage(loose.id, { parentId: sprintsId });
    expect(await stateOf(loose.id)).toBe(STATE.planned);

    await setState(loose.id, STATE.closed);
    await movePage(loose.id, { parentId: sprintsId });
    expect(await stateOf(loose.id)).toBe(STATE.closed);
  });
});

describe("task views", () => {
  it("« Current sprint » follows the current sprint, and is empty without one", async () => {
    const [s1, s2] = [await createRow(sprintsId, { title: "S1" }), await createRow(sprintsId, { title: "S2" })];
    const link = prop(await getDatabase(tasksId), KEYS.taskSprint).id;
    for (const [title, sprints] of [
      ["in S1", [s1.id]],
      ["in S2", [s2.id]],
      ["in backlog", []],
    ] as const)
      await createRow(tasksId, { title, properties: { [link]: [...sprints] } });

    const titles = async (view: string) => {
      const d = await getDatabase(tasksId);
      const config = d.views.find((v) => v.name === view)!.config;
      return applyView(d.rows, d.properties, config, "", d.filterValues).map((r) => r.title);
    };
    expect(await titles("Current sprint")).toEqual([]);
    expect(await titles("Backlog")).toEqual(["in backlog"]);
    expect(await titles("All tasks")).toHaveLength(3);

    await setState(s2.id, STATE.current);
    expect(await titles("Current sprint")).toEqual(["in S2"]);
    const d = await getDatabase(tasksId);
    expect(d.filterValues).toEqual({ [CURRENT_SPRINT]: { label: "Current sprint", value: s2.id } });
    expect(prefillFromFilters(d.views[0].config.filters!, d.properties, d.filterValues)).toEqual({ [link]: [s2.id] });
  });
});
