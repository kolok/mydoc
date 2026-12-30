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
import { disableFeature, enableFeature, listFeatures } from "@/server/actions/features";
import {
  archivePage,
  createPage,
  deletePagePermanently,
  duplicatePage,
  getSidebar,
  movePage,
  restorePage,
} from "@/server/actions/pages";
import { addSprintDatabases, addSprintPage, previewSprintChange, setCurrentSprint, setSprintState } from "../actions";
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

    expect(await previewSprintChange(sprintsId)).toEqual({ currentId: a, currentTitle: "A", moving: 3, staying: 1 });
    expect(await change(b, a)).toEqual({ moved: 3 });
    expect(await tasksIn(a)).toEqual(["done", "trashed"]);
    expect(await tasksIn(b)).toEqual(["already in B", "doing", "no status", "todo"]);
    expect(await states()).toEqual({ A: "closed", B: "current" });
    const [task] = await db.select().from(page).where(eq(page.id, backlog));
    expect(task.properties).toEqual({ [statusId]: "todo", [linkId]: null });
  });

  it("moves nothing for the first sprint", async () => {
    await addTask("in B", "todo", b);
    expect(await previewSprintChange(sprintsId)).toEqual({
      currentId: null,
      currentTitle: null,
      moving: 0,
      staying: 0,
    });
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

describe("setting the state of a sprint", () => {
  const set = (id: string, state: "planned" | "closed", expected: string) =>
    orRefused(setSprintState(sprintsId, id, state, expected));

  it("closes and reopens a sprint, without touching the current one", async () => {
    await change(a, null);
    await addTask("done", "done", b);
    await set(b, "closed", "planned");
    expect(await states()).toEqual({ A: "current", B: "closed" });
    await set(b, "planned", "closed");
    expect(await states()).toEqual({ A: "current", B: "planned" });
    expect(await tasksIn(b)).toEqual(["done"]);
  });

  it("can end the current sprint without starting another one", async () => {
    await change(a, null);
    await addTask("todo", "todo", a);
    await set(a, "planned", "current");
    expect(await states()).toEqual({ A: "planned", B: "planned" });
    expect(await tasksIn(a)).toEqual(["todo"]);
    expect(await previewSprintChange(sprintsId)).toMatchObject({ currentId: null });
  });

  it("refuses to close a sprint with unfinished tasks", async () => {
    await change(a, null);
    const task = await addTask("todo", "todo", a);
    await expect(set(a, "closed", "current")).rejects.toThrow(/“A” still has 1 unfinished task\./);
    expect(await states()).toEqual({ A: "current", B: "planned" });
    await updateRowProperty(task, statusId, "done");
    await set(a, "closed", "current");
    expect(await states()).toEqual({ A: "closed", B: "planned" });
  });

  it("refuses an outdated or invalid change", async () => {
    await change(a, null);
    await expect(set(a, "planned", "planned")).rejects.toThrow(/just been changed/);
    await expect(set(b, "current" as "planned", "planned")).rejects.toThrow();
    await expect(set(await addTask("t", "done", null), "closed", "planned")).rejects.toThrow(/no longer available/);
    await archiveRows([b]);
    await expect(set(b, "closed", "planned")).rejects.toThrow(/no longer available/);
    expect(await states()).toEqual({ A: "current" });
  });

  it("needs the feature and the right to edit", async () => {
    await db.update(workspaceMember).set({ role: "viewer" }).where(eq(workspaceMember.workspaceId, workspaceId));
    await expect(set(a, "closed", "planned")).rejects.toThrow("Access denied");
    await db.update(workspaceMember).set({ role: "owner" }).where(eq(workspaceMember.workspaceId, workspaceId));
    await disableFeature(workspaceId, "sprint");
    await expect(set(a, "closed", "planned")).rejects.toThrow(/not enabled/);
  });
});

describe("removing a sprint", () => {
  it("is refused for the current one", async () => {
    await change(a, null);
    expect(await archiveRows([b, a])).toEqual({ refused: expect.stringMatching(/“A” is the current sprint/) });
    expect(await archivePage(a)).toEqual({ refused: expect.stringMatching(/current sprint/) });
    expect(await movePage(a, { parentId: null })).toEqual({ refused: expect.stringMatching(/current sprint/) });
    expect(await deletePagePermanently(a)).toEqual({ refused: expect.stringMatching(/current sprint/) });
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

  it("also protects the unfinished tasks of a sprint that is moved out or deleted", async () => {
    await addTask("open", "todo", b);
    const refused = { refused: expect.stringMatching(/“B” still has 1 unfinished task\./) };
    expect(await archivePage(b)).toEqual(refused);
    expect(await movePage(b, { parentId: null })).toEqual(refused);
    expect(await deletePagePermanently(b)).toEqual(refused);
    expect((await getDatabase(sprintsId)).rows.map((r) => r.title)).toEqual(["A", "B"]);
  });

  it("is checked again when the sprint becomes the current one at the same time", async () => {
    await change(a, null);
    const [changed, archived] = await Promise.allSettled([change(b, a), archiveRows([b])]);
    const isRefused = archived.status === "fulfilled" && archived.value !== undefined;
    // Whichever comes first wins: the current sprint never ends up in the trash.
    expect(isRefused).toBe(changed.status === "fulfilled");
    expect(await isArchived(b)).toBe(changed.status === "rejected");
    expect(await states()).toMatchObject(isRefused ? { A: "closed", B: "current" } : { A: "current" });
  });

  it("does not prevent from removing tasks, or the whole page", async () => {
    await change(a, null);
    const task = await addTask("t", "todo", a);
    expect(await archiveRows([task])).toBeUndefined();
    expect(await archivePage(sprintsId)).toBeUndefined();
    expect(await isArchived(a)).toBe(true);
  });
});

describe("restoring a task", () => {
  const sprintOf = async (id: string) =>
    (await db.select().from(page).where(eq(page.id, id)))[0].properties[linkId] ?? null;

  it("returns it to the backlog when its sprint is in the trash", async () => {
    const [open, noStatus] = [await addTask("open", "todo", b), await addTask("no status", null, b)];
    await archiveRows([open, noStatus]);
    await archiveRows([b]);
    await restorePage(open);
    await restorePage(noStatus);
    expect([await sprintOf(open), await sprintOf(noStatus)]).toEqual([null, null]);
    expect((await getDatabase(tasksId)).rows.find((r) => r.id === open)?.properties[statusId]).toBe("todo");
  });

  it("returns it to the backlog when its sprint is deleted or no longer a sprint", async () => {
    const [inA, inB] = [await addTask("in A", "todo", a), await addTask("in B", "todo", b)];
    await archiveRows([inA, inB]);
    await deletePagePermanently(a);
    await movePage(b, { parentId: null });
    await restorePage(inA);
    await restorePage(inB);
    expect([await sprintOf(inA), await sprintOf(inB)]).toEqual([null, null]);
  });

  it("changes nothing when its sprint is available, or when it is done", async () => {
    const [inA, done] = [await addTask("in A", "todo", a), await addTask("done", "done", b)];
    await archiveRows([inA, done]);
    await archiveRows([b]);
    await restorePage(inA);
    await restorePage(done);
    expect([await sprintOf(inA), await sprintOf(done)]).toEqual([[a], [b]]);
  });

  it("also applies to the tasks restored with their database", async () => {
    const [inA, inB] = [await addTask("in A", "todo", a), await addTask("in B", "todo", b)];
    await archivePage(tasksId);
    await archiveRows([b]);
    await restorePage(tasksId);
    expect([await sprintOf(inA), await sprintOf(inB)]).toEqual([[a], null]);
  });

  it("keeps the sprints that will come back with their database", async () => {
    const [inA, inB] = [await addTask("in A", "todo", a), await addTask("in B", "todo", b)];
    await archiveRows([inB]);
    await archiveRows([b]);
    await archivePage(sprintsId);
    await archivePage(tasksId);
    await restorePage(tasksId);
    await restorePage(inB);
    await restorePage(sprintsId);
    expect([await sprintOf(inA), await sprintOf(inB)]).toEqual([[a], null]);
  });

  it("never leaves it in a sprint that is archived at the same time", async () => {
    const task = await addTask("open", "todo", b);
    await archiveRows([task]);
    await Promise.all([restorePage(task), archiveRows([b])]);
    // Whichever comes first wins: the sprint is kept, or the task goes to the backlog.
    expect(await sprintOf(task)).toEqual((await isArchived(b)) ? null : [b]);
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

describe("several boards", () => {
  /** Makes the test helpers act on another board. */
  const use = (board: Awaited<ReturnType<typeof boardOf>>) =>
    ({ tasksId, sprintsId, statusId, linkId, stateId } = board);

  it("each have their own current sprint and tasks", async () => {
    const first = { tasksId, sprintsId, statusId, linkId, stateId };
    await change(a, null);
    await addTask("first", "todo", a);

    const homeId = await addSprintPage(workspaceId);
    const second = await boardOf(homeId);
    use(second);
    const [c, d] = [await addSprint("C"), await addSprint("D")];
    expect(await previewSprintChange(sprintsId)).toMatchObject({ currentId: null, moving: 0, staying: 0 });
    await change(c, null);
    await addTask("second", "todo", c);
    await change(d, c);
    expect(await tasksIn(d)).toEqual(["second"]);

    use(first);
    expect(await states()).toEqual({ A: "current", B: "planned" });
    expect(await tasksIn(a)).toEqual(["first"]);
    await expect(change(d, a)).rejects.toThrow(/no longer available/);
    await change(b, a);
    use(second);
    expect(await states()).toEqual({ C: "closed", D: "current" });
  });

  it("are numbered, and the marketplace keeps opening the first one", async () => {
    const { id: homeId } = (await listFeatures(workspaceId)).features[0].page!;
    for (const title of ["Sprints 2", "Sprints 3"]) {
      const id = await addSprintPage(workspaceId);
      expect((await getSidebar(workspaceId)).pages.find((p) => p.id === id)?.title).toBe(title);
    }
    expect((await listFeatures(workspaceId)).features[0].page).toEqual({ id: homeId, archived: false });
    await archivePage(homeId);
    expect((await listFeatures(workspaceId)).features[0].page?.archived).toBe(false);
  });

  it("can be added inside a page, after its other children", async () => {
    const parent = await createPage({ workspaceId, title: "Team" });
    await createPage({ workspaceId, parentId: parent.id, title: "Notes" });
    const created = await addSprintDatabases(parent.id);
    const children = await db.select().from(page).where(eq(page.parentId, parent.id)).orderBy(page.position);
    expect(children.map((x) => x.title)).toEqual(["Notes", "Tasks", "Sprints"]);
    expect(created).toEqual(children.slice(1).map((x) => x.id));
    await expect(addSprintDatabases(tasksId)).rejects.toThrow(/only be added to a page/);
  });

  it("need the feature and the right to edit", async () => {
    const parent = await createPage({ workspaceId, title: "Team" });
    expect((await getSidebar(workspaceId)).enabledFeatures).toEqual(["sprint"]);
    await db.update(workspaceMember).set({ role: "viewer" }).where(eq(workspaceMember.workspaceId, workspaceId));
    await expect(addSprintPage(workspaceId)).rejects.toThrow("Access denied");
    await expect(addSprintDatabases(parent.id)).rejects.toThrow("Access denied");
    await db.update(workspaceMember).set({ role: "owner" }).where(eq(workspaceMember.workspaceId, workspaceId));
    await disableFeature(workspaceId, "sprint");
    expect((await getSidebar(workspaceId)).enabledFeatures).toEqual([]);
    await expect(addSprintPage(workspaceId)).rejects.toThrow(/not enabled/);
    await expect(addSprintDatabases(parent.id)).rejects.toThrow(/not enabled/);
  });
});
