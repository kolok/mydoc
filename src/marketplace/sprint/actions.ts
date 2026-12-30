"use server";
import { and, count, eq, isNull, sql } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/lib/db";
import { databaseProperty, page } from "@/lib/db/schema";
import { RefusalError, reportRefusal } from "@/lib/refusal";
import { ForbiddenError, requireFeature, requirePage } from "@/server/dal";
import { patchProperties } from "@/server/row-properties";
import { countTasks, findCurrent, findStateProperty, lockSprints, tasksOf } from "./board";
import { createBoard, install } from "./install";
import { KEYS, STATE } from "./keys";
import { whyKeep } from "./messages";

async function requireSprints(sprintsDatabaseId: string) {
  const { page: sprints } = await requirePage(z.uuid().parse(sprintsDatabaseId), "edit");
  const { user } = await requireFeature(sprints.workspaceId, "sprint", "edit");
  const stateId = await findStateProperty(db, sprints.id);
  if (!stateId) throw new ForbiddenError("Unknown sprints database");
  return { user, stateId };
}

/** What changing the current sprint would do to the tasks of the one that ends. */
export async function previewSprintChange(sprintsDatabaseId: string) {
  const { stateId } = await requireSprints(sprintsDatabaseId);
  const current = await findCurrent(db, sprintsDatabaseId, stateId);
  const { unfinished, done } = await countTasks(
    db,
    sprintsDatabaseId,
    current.map((s) => s.id),
  );
  return {
    currentId: current[0]?.id ?? null,
    currentTitle: current[0]?.title ?? null,
    moving: unfinished,
    staying: done,
  };
}

/**
 * Makes a sprint the current one. The previous one is closed, and its unfinished tasks move to the new one.
 * `expectedCurrentId` is the current sprint the user saw: the change is refused if it is another one by now.
 */
export async function setCurrentSprint(
  sprintsDatabaseId: string,
  nextSprintId: string,
  expectedCurrentId: string | null,
) {
  const { user, stateId } = await requireSprints(sprintsDatabaseId);
  const nextId = z.uuid().parse(nextSprintId);
  const expectedId = z.uuid().nullable().parse(expectedCurrentId);

  return reportRefusal(() =>
    db.transaction(async (tx) => {
      await lockSprints(tx, sprintsDatabaseId);
      const current = await findCurrent(tx, sprintsDatabaseId, stateId);
      if ((current[0]?.id ?? null) !== expectedId)
        throw new RefusalError("The current sprint has just been changed. Check it, then try again.");
      const [next] = await tx
        .select({ id: page.id })
        .from(page)
        .where(
          and(
            eq(page.id, nextId),
            eq(page.parentId, sprintsDatabaseId),
            eq(page.parentKind, "database"),
            isNull(page.archivedAt),
          ),
        );
      if (!next) throw new RefusalError("This sprint is no longer available.");
      if (nextId === expectedId) throw new RefusalError("This sprint is already the current one.");

      const stamp = { lastEditedBy: user.id, updatedAt: new Date() };
      const tasks = await tasksOf(
        tx,
        sprintsDatabaseId,
        current.map((s) => s.id).filter((id) => id !== nextId),
      );
      const moved = tasks
        ? await tx
            .update(page)
            .set({ properties: patchProperties({ [tasks.linkId]: [nextId] }), ...stamp })
            .where(sql`${tasks.attached} AND NOT ${tasks.done}`)
            .returning({ id: page.id })
        : [];
      // Every sprint marked as current, even in the trash: only one may be left.
      await tx
        .update(page)
        .set({ properties: patchProperties({ [stateId]: STATE.closed }), ...stamp })
        .where(
          and(eq(page.parentId, sprintsDatabaseId), sql`${page.properties}->>${stateId}::text = ${STATE.current}`),
        );
      await tx
        .update(page)
        .set({ properties: patchProperties({ [stateId]: STATE.current }), ...stamp })
        .where(eq(page.id, nextId));
      return { moved: moved.length };
    }),
  );
}

/**
 * Plans, closes or reopens a sprint. When it is the current one, there is no current sprint any more.
 * To make a sprint the current one, use `setCurrentSprint`. A sprint with unfinished tasks cannot be closed.
 * `expectedState` is the state the user saw: the change is refused if it is another one by now.
 */
export async function setSprintState(
  sprintsDatabaseId: string,
  sprintId: string,
  nextState: "planned" | "closed",
  expectedState: string,
) {
  const { user, stateId } = await requireSprints(sprintsDatabaseId);
  const id = z.uuid().parse(sprintId);
  const state = z.enum([STATE.planned, STATE.closed]).parse(nextState);
  const expected = z.enum(STATE).parse(expectedState);

  return reportRefusal(() =>
    db.transaction(async (tx) => {
      await lockSprints(tx, sprintsDatabaseId);
      const [sprint] = await tx
        .select({ title: page.title, properties: page.properties })
        .from(page)
        .where(
          and(
            eq(page.id, id),
            eq(page.parentId, sprintsDatabaseId),
            eq(page.parentKind, "database"),
            isNull(page.archivedAt),
          ),
        );
      if (!sprint) throw new RefusalError("This sprint is no longer available.");
      if ((sprint.properties[stateId] ?? STATE.planned) !== expected)
        throw new RefusalError("The state of this sprint has just been changed. Check it, then try again.");
      if (state === STATE.closed) {
        const { unfinished } = await countTasks(tx, sprintsDatabaseId, [id]);
        const reason = whyKeep(sprint.title, false, unfinished);
        if (reason) throw new RefusalError(reason);
      }
      await tx
        .update(page)
        .set({ properties: patchProperties({ [stateId]: state }), lastEditedBy: user.id, updatedAt: new Date() })
        .where(eq(page.id, id));
    }),
  );
}

/** Creates another page with its own tasks and sprints, independent from the others. Returns the page. */
export async function addSprintPage(workspaceId: string) {
  const { user } = await requireFeature(z.uuid().parse(workspaceId), "sprint", "edit");
  const [{ boards }] = await db
    .select({ boards: count() })
    .from(databaseProperty)
    .innerJoin(page, eq(page.id, databaseProperty.databaseId))
    .where(
      and(
        eq(page.workspaceId, workspaceId),
        isNull(page.archivedAt),
        sql`${databaseProperty.config}->>'systemKey' = ${KEYS.sprintState}`,
      ),
    );
  const title = boards ? `Sprints ${boards + 1}` : "Sprints";
  return db.transaction((tx) => install(tx, { workspaceId, userId: user.id }, title));
}

/** Creates the two databases inside an existing page. Returns them, for the editor to embed. */
export async function addSprintDatabases(pageId: string) {
  const { user, page: parent } = await requirePage(z.uuid().parse(pageId), "edit");
  await requireFeature(parent.workspaceId, "sprint", "edit");
  if (parent.kind !== "page" || parent.archivedAt) throw new ForbiddenError("Sprints can only be added to a page");
  return db.transaction((tx) => createBoard(tx, { workspaceId: parent.workspaceId, userId: user.id }, parent.id));
}
