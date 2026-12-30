import { and, eq } from "drizzle-orm";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { db } from "@/lib/db";
import { databaseProperty, page, user, workspace, workspaceMember, type WorkspaceRole } from "@/lib/db/schema";
import { example } from "@/marketplace/example";
import { features } from "@/marketplace/registry.server";
import { RefusalError } from "@/lib/refusal";
import { archiveRows, createRow, getDatabase, updateProperty, updateRowProperty } from "@/server/actions/databases";
import { disableFeature, enableFeature, listFeatures } from "@/server/actions/features";
import {
  archivePage,
  createPage,
  deletePagePermanently,
  duplicatePage,
  movePage,
  restorePage,
} from "@/server/actions/pages";
import { requireFeature } from "@/server/dal";

const USER = { id: "u2", name: "Grace", email: "grace@example.com" };
vi.mock("next/headers", () => ({ headers: async () => new Headers() }));
vi.mock("@/lib/auth", () => ({ auth: { api: { getSession: async () => ({ user: USER }) } } }));
vi.mock("@/marketplace/registry.server", () => ({ features: [] }));

let workspaceId: string;
const setRole = (role: WorkspaceRole) =>
  db.update(workspaceMember).set({ role }).where(eq(workspaceMember.workspaceId, workspaceId));
const checklists = () =>
  db
    .select()
    .from(page)
    .where(and(eq(page.workspaceId, workspaceId), eq(page.kind, "database")));
const card = async () => (await listFeatures(workspaceId)).features[0];

beforeEach(async () => {
  features.splice(0, features.length, example);
  await db.insert(user).values(USER).onConflictDoNothing();
  const [ws] = await db.insert(workspace).values({ name: "Test" }).returning();
  workspaceId = ws.id;
  await db.insert(workspaceMember).values({ workspaceId, userId: USER.id, role: "owner" });
});

describe("enabling a feature", () => {
  it("installs its database and is limited to the workspace", async () => {
    expect(await card()).toMatchObject({ key: "example", enabled: false, page: null });
    const { id, archived } = await enableFeature(workspaceId, "example");
    expect(archived).toBe(false);
    expect((await getDatabase(id)).properties.map((p) => p.name)).toEqual(["Name", "Status"]);
    expect(await card()).toMatchObject({ enabled: true, page: { id, archived: false } });
    await requireFeature(workspaceId, "example");

    const [other] = await db.insert(workspace).values({ name: "Other" }).returning();
    await db.insert(workspaceMember).values({ workspaceId: other.id, userId: USER.id, role: "owner" });
    await expect(requireFeature(other.id, "example")).rejects.toThrow(/not enabled/);
  });

  it("installs once when enabled twice at the same time", async () => {
    const pages = await Promise.all([1, 2, 3].map(() => enableFeature(workspaceId, "example")));
    expect(new Set(pages.map((p) => p.id)).size).toBe(1);
    expect(await checklists()).toHaveLength(1);
  });

  it("keeps the pages when disabled, and finds them again", async () => {
    const { id } = await enableFeature(workspaceId, "example");
    await disableFeature(workspaceId, "example");
    expect(await card()).toMatchObject({ enabled: false });
    await expect(requireFeature(workspaceId, "example")).rejects.toThrow(/not enabled/);
    expect((await getDatabase(id)).database.id).toBe(id);
    expect(await enableFeature(workspaceId, "example")).toEqual({ id, archived: false });
    expect(await checklists()).toHaveLength(1);
  });

  it("points to the page to restore when it is in the trash, and reinstalls once deleted", async () => {
    const { id } = await enableFeature(workspaceId, "example");
    await archivePage(id);
    expect(await enableFeature(workspaceId, "example")).toEqual({ id, archived: true });
    await restorePage(id);
    expect((await card()).page).toEqual({ id, archived: false });

    // A database kept inside a page: the page is what gets opened and restored.
    const parent = await createPage({ workspaceId, title: "Team" });
    await movePage(id, { parentId: parent.id });
    expect((await card()).page).toEqual({ id: parent.id, archived: false });
    await archivePage(parent.id);
    expect((await card()).page).toEqual({ id: parent.id, archived: true });

    await deletePagePermanently(parent.id);
    expect((await card()).page).toBeNull();
    expect((await enableFeature(workspaceId, "example")).id).not.toBe(id);
  });

  it("installs nothing if the installation fails", async () => {
    features[0] = {
      ...example,
      install: async (...args) => {
        await example.install(...args);
        throw new Error("boom");
      },
    };
    await expect(enableFeature(workspaceId, "example")).rejects.toThrow("boom");
    expect(await checklists()).toHaveLength(0);
    expect((await card()).enabled).toBe(false);
  });

  it("is refused to editors, viewers and other workspaces", async () => {
    for (const role of ["editor", "viewer"] as const) {
      await setRole(role);
      expect((await listFeatures(workspaceId)).canManage).toBe(false);
      await expect(enableFeature(workspaceId, "example")).rejects.toThrow("Access denied");
      await expect(disableFeature(workspaceId, "example")).rejects.toThrow("Access denied");
    }
    const [other] = await db.insert(workspace).values({ name: "Other" }).returning();
    await expect(enableFeature(other.id, "example")).rejects.toThrow("Access denied");
    await expect(listFeatures(other.id)).rejects.toThrow("Access denied");
    await setRole("owner");
    await expect(enableFeature(workspaceId, "unknown")).rejects.toThrow("Unknown feature");
  });
});

describe("rules of a feature", () => {
  let databaseId: string;
  let statusId: string;

  beforeEach(async () => {
    const isLocked = (r: { properties: Record<string, unknown> }) => Object.values(r.properties).includes("doing");
    const refuse = async (locked: boolean) => {
      if (locked) throw new RefusalError("Row in progress");
    };
    features[0] = {
      ...example,
      beforeArchive: (_tx, _db, rows) => refuse(rows.some(isLocked)),
      beforeMove: (_tx, _db, row) => refuse(isLocked(row)),
      onDuplicate: (database) => ({ [database.properties["example.status"].id]: "todo" }),
      filterValues: async (_db, database) => ({ $self: { label: "This list", value: database.id } }),
    };
    databaseId = (await enableFeature(workspaceId, "example")).id;
    const [status] = await db
      .select()
      .from(databaseProperty)
      .where(and(eq(databaseProperty.databaseId, databaseId), eq(databaseProperty.name, "Status")));
    statusId = status.id;
  });
  const isArchived = async (id: string) =>
    (await db.select({ at: page.archivedAt }).from(page).where(eq(page.id, id)))[0].at !== null;

  it("can refuse that a row is archived, deleted or moved out, even while disabled", async () => {
    const locked = await createRow(databaseId, { properties: { [statusId]: "doing" } });
    const free = await createRow(databaseId, { properties: { [statusId]: "todo" } });
    await disableFeature(workspaceId, "example");
    const refused = { refused: "Row in progress" };
    expect(await archiveRows([free.id, locked.id])).toEqual(refused);
    expect(await archivePage(locked.id)).toEqual(refused);
    expect(await deletePagePermanently(locked.id)).toEqual(refused);
    expect(await movePage(locked.id, { parentId: null })).toEqual(refused);
    expect(await isArchived(free.id)).toBe(false);
    await archiveRows([free.id]);
    expect(await isArchived(free.id)).toBe(true);
    // The rules are about rows: the whole database can still go to the trash.
    await archivePage(databaseId);
    expect(await isArchived(databaseId)).toBe(true);
  });

  it("can reset values in the copy of a row", async () => {
    const row = await createRow(databaseId, { properties: { [statusId]: "doing" } });
    expect((await duplicatePage(row.id)).properties).toEqual({ [statusId]: "todo" });
  });

  it("can repair restored rows, and restores nothing if that fails", async () => {
    const row = await createRow(databaseId, { properties: { [statusId]: "todo" } });
    const restored: string[] = [];
    features[0] = { ...features[0], onRestore: async (_tx, _db, rows) => void restored.push(...rows.map((r) => r.id)) };
    await archiveRows([row.id]);
    await restorePage(row.id);
    expect(restored).toEqual([row.id]);

    await archiveRows([row.id]);
    features[0] = { ...features[0], onRestore: () => Promise.reject(new Error("boom")) };
    await expect(restorePage(row.id)).rejects.toThrow("boom");
    expect(await isArchived(row.id)).toBe(true);
    // Out of its database, still in the trash, the row becomes an ordinary page: no rule applies.
    await archivePage(databaseId);
    await restorePage(row.id);
    expect(await isArchived(row.id)).toBe(false);
  });

  it("can provide relation filter values, for its own databases only", async () => {
    expect((await getDatabase(databaseId)).filterValues).toEqual({ $self: { label: "This list", value: databaseId } });
    const plain = await createPage({ workspaceId, kind: "database" });
    expect((await getDatabase(plain.id)).filterValues).toEqual({});
  });

  it("can reserve a property for its own actions", async () => {
    features[0] = { ...features[0], readOnlyKeys: ["example.status"] };
    const row = await createRow(databaseId, { properties: { [statusId]: "doing" } });
    expect(row.properties).toEqual({});
    await expect(updateRowProperty(row.id, statusId, "done")).rejects.toThrow(/managed/);
    await expect(updateProperty(statusId, { config: { options: [] } })).rejects.toThrow(/managed/);
    expect((await updateProperty(statusId, { name: "State" })).name).toBe("State");
  });
});
