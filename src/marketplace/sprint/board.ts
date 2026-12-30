import "server-only";
import { and, eq, inArray, isNull, or, sql, type SQL } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import type { PropertyDef } from "@/lib/database-engine";
import type { DB, Tx } from "@/lib/db";
import { databaseProperty, page } from "@/lib/db/schema";
import { KEYS, STATE } from "./keys";

type Conn = DB | Tx;

/** Serializes the changes of a « Sprints » database: current sprint, archiving. */
export async function lockSprints(tx: Tx, sprintsId: string) {
  await tx.select({ id: page.id }).from(page).where(eq(page.id, sprintsId)).for("update");
}

const hasKey = (key: string) => sql`${databaseProperty.config}->>'systemKey' = ${key}`;

/** Id of the « State » property, or undefined when this is not a « Sprints » database. */
export async function findStateProperty(conn: Conn, sprintsId: string): Promise<string | undefined> {
  const [state] = await conn
    .select({ id: databaseProperty.id })
    .from(databaseProperty)
    .where(and(eq(databaseProperty.databaseId, sprintsId), hasKey(KEYS.sprintState)));
  return state?.id;
}

const inDatabase = (databaseId: string) =>
  and(eq(page.parentId, databaseId), eq(page.parentKind, "database"), isNull(page.archivedAt));

/** Current sprint. There is one at most, but the code tolerates more in order to repair it. */
export async function findCurrent(conn: Conn, sprintsId: string, stateId: string) {
  return conn
    .select({ id: page.id, title: page.title })
    .from(page)
    .where(and(inDatabase(sprintsId), sql`${page.properties}->>${stateId}::text = ${STATE.current}`))
    .orderBy(page.position, page.id);
}

/** Ids of the status options that count as done. */
export function doneOptionIds(statusConfig: PropertyDef["config"] | undefined): string[] {
  return (statusConfig?.options ?? []).filter((o) => o.done).map((o) => o.id);
}

/**
 * Among the given sprints, those that tasks can still be attached to: the ones out of the trash, and the ones
 * that went there with their whole database, since they come back with it.
 */
export async function findUsableSprints(conn: Conn, sprintsId: string, sprintIds: string[]): Promise<Set<string>> {
  const database = alias(page, "sprints_database");
  const rows = await conn
    .select({ id: page.id })
    .from(page)
    .innerJoin(database, and(eq(database.id, page.parentId), eq(page.parentKind, "database")))
    .where(
      and(
        eq(database.id, sprintsId),
        inArray(page.id, sprintIds),
        or(isNull(page.archivedAt), eq(page.archivedAt, database.archivedAt)),
      ),
    );
  return new Set(rows.map((r) => r.id));
}

export interface TasksOf {
  /** « Sprint » relation property. */
  linkId: string;
  /** Tasks (not in the trash) attached to one of the sprints. */
  attached: SQL;
  /** Among them, those whose status counts as done. */
  done: SQL;
}

/** Conditions on the tasks of the given sprints, or null when the « Tasks » database no longer exists. */
export async function tasksOf(conn: Conn, sprintsId: string, sprintIds: string[]): Promise<TasksOf | null> {
  const [link] = await conn
    .select()
    .from(databaseProperty)
    .where(and(hasKey(KEYS.taskSprint), sql`${databaseProperty.config}->>'relationDatabaseId' = ${sprintsId}`));
  if (!link) return null;
  const [status] = await conn
    .select()
    .from(databaseProperty)
    .where(and(eq(databaseProperty.databaseId, link.databaseId), hasKey(KEYS.taskStatus)));
  const doneIds = doneOptionIds(status?.config);

  const isLinked = sprintIds.map((id) => sql`${page.properties}->${link.id}::text @> ${JSON.stringify([id])}::jsonb`);
  return {
    linkId: link.id,
    attached: sql`(${inDatabase(link.databaseId)} AND ${isLinked.length ? sql`(${sql.join(isLinked, sql` OR `)})` : sql`false`})`,
    done: doneIds.length
      ? sql`COALESCE(${inArray(sql`${page.properties}->>${status.id}::text`, doneIds)}, false)`
      : sql`false`,
  };
}

/** Number of tasks of the given sprints, done or not. */
export async function countTasks(conn: Conn, sprintsId: string, sprintIds: string[]) {
  const tasks = await tasksOf(conn, sprintsId, sprintIds);
  if (!tasks) return { done: 0, unfinished: 0 };
  const [counts] = await conn
    .select({
      done: sql<number>`(count(*) FILTER (WHERE ${tasks.done}))::int`,
      unfinished: sql<number>`(count(*) FILTER (WHERE NOT ${tasks.done}))::int`,
    })
    .from(page)
    .where(tasks.attached);
  return counts;
}
