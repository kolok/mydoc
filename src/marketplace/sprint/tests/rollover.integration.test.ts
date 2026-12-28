import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { db } from "@/lib/db";
import { page, user, workspace, workspaceMember, type WorkspaceRole } from "@/lib/db/schema";
import { orRefused } from "@/lib/refusal";
import {
  addProperty,
  archiveRows,
  createRow,
  getDatabase,
  updateProperty,
  updateRowProperty,
} from "@/server/actions/databases";
import { disableFeature, enableFeature } from "@/server/actions/features";
import { archivePage, deletePagePermanently, duplicatePage, movePage } from "@/server/actions/pages";
import { previewSprintChange, setCurrentSprint } from "../actions";
import { KEYS } from "../keys";

const USER = { id: "u4", name: "Alan", email: "alan@example.com" };
vi.mock("next/headers", () => ({ headers: async () => new Headers() }));
vi.mock("@/lib/auth", () => ({ auth: { api: { getSession: async () => ({ user: USER }) } } }));
vi.mock("@/marketplace/registry.server", async () => ({ features: [(await import("..")).sprint] }));

let workspaceId: string;
let tasksId: string;
let sprintsId: string;
let statusId: string;
let linkId: string;
let stateId: string;
let a: string;
let b: string;

async function boardOf(homeId: string) {
  const [tasks, sprints] = await db.select().from(page).where(eq(page.parentId, homeId)).orderBy(page.position);
  const id = async (databaseId: string, key: string) =>
    (await getDatabase(databaseId)).properties.find((p) => p.config.systemKey === key)!.id;
  return {
    tasksId: tasks.id,
    sprintsId: sprints.id,
    statusId: await id(tasks.id, KEYS.taskStatus),
    linkId: await id(tasks.id, KEYS.taskSprint),
    stateId: await id(sprints.id, KEYS.sprintState),
  };
}
const addSprint = async (title: string) => (await createRow(sprintsId, { title })).id;
const addTask = async (title: string, status: string | null, sprintId: string | null) =>
  (await createRow(tasksId, { title, properties: { [statusId]: status, [linkId]: sprintId ? [sprintId] : null } })).id;
const change = (next: string, expected: string | null) => orRefused(setCurrentSprint(sprintsId, next, expected));

/** Titles of the tasks of a sprint, including those in the trash. */
const tasksIn = async (sprintId: string) =>
  (await db.select().from(page).where(eq(page.parentId, tasksId)).orderBy(page.title))
    .filter((t) => (t.properties[linkId] as string[] | null)?.includes(sprintId))
    .map((t) => t.title);
const states = async () =>
  Object.fromEntries((await getDatabase(sprintsId)).rows.map((r) => [r.title, r.properties[stateId]]));
const isArchived = async (id: string) =>
  (await db.select({ at: page.archivedAt }).from(page).where(eq(page.id, id)))[0].at !== null;

beforeEach(async () => {
  await db.insert(user).values(USER).onConflictDoNothing();
  const [ws] = await db.insert(workspace).values({ name: "Test" }).returning();
  workspaceId = ws.id;
  await db.insert(workspaceMember).values({ workspaceId, userId: USER.id, role: "owner" });
  const { id: homeId } = await enableFeature(workspaceId, "sprint");
  ({ tasksId, sprintsId, statusId, linkId, stateId } = await boardOf(homeId));
  a = await addSprint("A");
  b = await addSprint("B");
});

describe("changing the current sprint", () => {
  it("moves unfinished tasks only, and closes the previous sprint", async () => {
    await change(a, null);
    await addTask("todo", "todo", a);
    await addTask("doing", "doing", a);
    await addTask("no status", null, a);
    await addTask("done", "done", a);
    await archiveRows([await addTask("trashed", "todo", a)]);
    const backlog = await addTask("backlog", "todo", null);
    await addTask("already in B", "todo", b);

    expect(await previewSprintChange(sprintsId)).toEqual({ currentId: a, moving: 3, staying: 1 });
    expect(await change(b, a)).toEqual({ moved: 3 });
    expect(await tasksIn(a)).toEqual(["done", "trashed"]);
    expect(await tasksIn(b)).toEqual(["already in B", "doing", "no status", "todo"]);
    expect(await states()).toEqual({ A: "closed", B: "current" });
    const [task] = await db.select().from(page).where(eq(page.id, backlog));
    expect(task.properties).toEqual({ [statusId]: "todo", [linkId]: null });
  });

  it("moves nothing for the first sprint", async () => {
    await addTask("in B", "todo", b);
    expect(await previewSprintChange(sprintsId)).toEqual({ currentId: null, moving: 0, staying: 0 });
    expect(await change(a, null)).toEqual({ moved: 0 });
    expect(await tasksIn(b)).toEqual(["in B"]);
    expect(await states()).toEqual({ A: "current", B: "planned" });
  });

  it("follows the « counts as done » setting, not the name of the status", async () => {
    const options = [
      { id: "todo", name: "Done", color: "gray" as const },
      { id: "dropped", name: "Cancelled", color: "red" as const, done: true },
    ];
    await updateProperty(statusId, { name: "Progress", config: { options } });
    await change(a, null);
    await addTask("named done", "todo", a);
    await addTask("cancelled", "dropped", a);
    await change(b, a);
    expect(await tasksIn(a)).toEqual(["cancelled"]);
    expect(await tasksIn(b)).toEqual(["named done"]);
  });

  it("moves every task when no status counts as done", async () => {
    await updateProperty(statusId, { config: { options: [{ id: "done", name: "Done", color: "green" }] } });
    await change(a, null);
    await addTask("t", "done", a);
    expect(await change(b, a)).toEqual({ moved: 1 });
  });

  it("can go back to a closed sprint, with the same rule", async () => {
    await change(a, null);
    await addTask("todo", "todo", a);
    await addTask("done", "done", a);
    await change(b, a);
    await change(a, b);
    expect(await tasksIn(a)).toEqual(["done", "todo"]);
    expect(await states()).toEqual({ A: "current", B: "closed" });
  });

  it("lets only one of two simultaneous changes through", async () => {
    await change(a, null);
    await addTask("todo", "todo", a);
    const c = await addSprint("C");
    const results = await Promise.allSettled([change(b, a), change(c, a)]);
    expect(results.map((r) => r.status).sort()).toEqual(["fulfilled", "rejected"]);
    expect(Object.values(await states()).filter((s) => s === "current")).toHaveLength(1);
    const winner = results[0].status === "fulfilled" ? b : c;
    expect(await tasksIn(winner)).toEqual(["todo"]);
  });

  it("keeps the values edited on the tasks during the change", async () => {
    const { id: noteId } = await addProperty(tasksId, { name: "Note", type: "text" });
    await change(a, null);
    const ids = await Promise.all(Array.from({ length: 10 }, (_, i) => addTask(`t${i}`, "todo", a)));
    await Promise.all([change(b, a), ...ids.map((id) => updateRowProperty(id, noteId, "kept"))]);
    const rows = (await getDatabase(tasksId)).rows;
    expect(rows.every((r) => r.properties[noteId] === "kept")).toBe(true);
    expect(await tasksIn(b)).toHaveLength(10);
  });

  it("changes nothing if a step fails", async () => {
    await change(a, null);
    await addTask("todo", "todo", a);
    await db.execute(`
      CREATE OR REPLACE FUNCTION fail_state() RETURNS trigger AS $$ BEGIN RAISE EXCEPTION 'boom'; END $$ LANGUAGE plpgsql;
      CREATE TRIGGER fail_state BEFORE UPDATE ON page FOR EACH ROW WHEN (NEW.id = '${b}') EXECUTE FUNCTION fail_state()`);
    try {
      await expect(change(b, a)).rejects.toThrow();
    } finally {
      await db.execute("DROP TRIGGER fail_state ON page");
    }
    expect(await tasksIn(a)).toEqual(["todo"]);
    expect(await states()).toEqual({ A: "current", B: "planned" });
  });

  it("refuses an invalid sprint", async () => {
    await change(a, null);
    await expect(change(a, a)).rejects.toThrow(/already the current one/);
    await expect(change(b, null)).rejects.toThrow(/just been changed/);
    const task = await addTask("t", "todo", null);
    await expect(change(task, a)).rejects.toThrow(/no longer available/);
    await archiveRows([b]);
    await expect(change(b, a)).rejects.toThrow(/no longer available/);
    await expect(setCurrentSprint(tasksId, a, null)).rejects.toThrow("Unknown sprints database");
  });

  it("is open to editors, not to viewers, and needs the feature", async () => {
    const setRole = (role: WorkspaceRole) =>
      db.update(workspaceMember).set({ role }).where(eq(workspaceMember.workspaceId, workspaceId));
    await setRole("viewer");
    await expect(change(a, null)).rejects.toThrow("Access denied");
    await expect(previewSprintChange(sprintsId)).rejects.toThrow("Access denied");
    await setRole("editor");
    await change(a, null);
    await setRole("owner");
    await disableFeature(workspaceId, "sprint");
    await expect(change(b, a)).rejects.toThrow(/not enabled/);
  });
});

describe("removing a sprint", () => {
  it("is refused for the current one", async () => {
    await change(a, null);
    expect(await archiveRows([b, a])).toEqual({ refused: expect.stringMatching(/“A” is the current sprint/) });
    expect(await archivePage(a)).toEqual({ refused: expect.stringMatching(/current sprint/) });
    expect(await movePage(a, { parentId: null })).toEqual({ refused: expect.stringMatching(/current sprint/) });
    await expect(deletePagePermanently(a)).rejects.toThrow(/current sprint/);
    expect([await isArchived(a), await isArchived(b)]).toEqual([false, false]);
  });

  it("is refused while it has unfinished tasks", async () => {
    await addTask("done", "done", b);
    const open = await addTask("open", "todo", b);
    expect(await archiveRows([b])).toEqual({ refused: expect.stringMatching(/“B” still has 1 unfinished task\./) });
    await updateRowProperty(open, linkId, null);
    expect(await archiveRows([b])).toBeUndefined();
    expect(await isArchived(b)).toBe(true);
  });

  it("does not prevent from removing tasks, or the whole page", async () => {
    await change(a, null);
    const task = await addTask("t", "todo", a);
    expect(await archiveRows([task])).toBeUndefined();
    expect(await archivePage(sprintsId)).toBeUndefined();
    expect(await isArchived(a)).toBe(true);
  });
});

it("a duplicated database is an ordinary one, without the current sprint filter", async () => {
  await change(a, null);
  await addTask("t", "todo", a);
  const copy = await getDatabase((await duplicatePage(tasksId)).id);
  expect(copy.feature).toBeNull();
  expect(copy.filterValues).toEqual({});
  expect(copy.views.map((v) => v.config.filters?.length ?? 0)).toEqual([0, 1, 0]);
  await change(b, a);
  expect((await getDatabase(copy.database.id)).rows[0].properties).toEqual(copy.rows[0].properties);
});
