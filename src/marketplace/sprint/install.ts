import "server-only";
import { randomUUID } from "node:crypto";
import { defaultStatusOptions, type SelectOption } from "@/lib/database-engine";
import type { Tx } from "@/lib/db";
import { databaseProperty, databaseView, page } from "@/lib/db/schema";
import { positionAfter, positionsAfter } from "@/lib/ordering";
import { writeDatabasesPage } from "@/server/page-content";
import { nextPosition } from "@/server/tree";
import { CURRENT_SPRINT, KEYS, STATE } from "./keys";

const STATE_OPTIONS: SelectOption[] = [
  { id: STATE.planned, name: "Planned", color: "gray" },
  { id: STATE.current, name: "Current", color: "blue" },
  { id: STATE.closed, name: "Closed", color: "green", done: true },
];

interface Context {
  workspaceId: string;
  userId: string;
}

/** Creates a page with a « Tasks » and a « Sprints » database. Returns the page. */
export async function install(tx: Tx, ctx: Context, title = "Sprints") {
  const [home] = await tx
    .insert(page)
    .values({
      workspaceId: ctx.workspaceId,
      createdBy: ctx.userId,
      lastEditedBy: ctx.userId,
      title,
      icon: "🏃",
      position: await nextPosition(tx, ctx.workspaceId, null),
    })
    .returning({ id: page.id });
  await writeDatabasesPage(tx, home.id, await createBoard(tx, ctx, home.id));
  return home.id;
}

/** Creates the two linked databases inside a page. Returns them in display order. */
export async function createBoard(tx: Tx, { workspaceId, userId }: Context, parentId: string) {
  const [tasks, sprints] = [randomUUID(), randomUUID()];
  const [status, sprint, startDate] = [randomUUID(), randomUUID(), randomUUID()];
  const [p1, p2, p3, p4] = positionsAfter(null, 4);

  const position = await nextPosition(tx, workspaceId, parentId);
  const database = {
    workspaceId,
    parentId,
    parentKind: "page",
    kind: "database",
    createdBy: userId,
    lastEditedBy: userId,
  } as const;
  await tx.insert(page).values([
    { ...database, id: tasks, title: "Tasks", position },
    { ...database, id: sprints, title: "Sprints", position: positionAfter(position) },
  ]);
  await tx.insert(databaseProperty).values([
    { databaseId: tasks, name: "Name", type: "title", config: {}, position: p1 },
    {
      id: status,
      databaseId: tasks,
      name: "Status",
      type: "status",
      config: { systemKey: KEYS.taskStatus, options: defaultStatusOptions() },
      position: p2,
    },
    {
      id: sprint,
      databaseId: tasks,
      name: "Sprint",
      type: "relation",
      config: { systemKey: KEYS.taskSprint, relationDatabaseId: sprints, relationLimit: 1 },
      position: p3,
    },
    { databaseId: tasks, name: "Assignee", type: "person", config: {}, position: p4 },
    { databaseId: sprints, name: "Name", type: "title", config: {}, position: p1 },
    {
      databaseId: sprints,
      name: "State",
      type: "status",
      config: { systemKey: KEYS.sprintState, options: STATE_OPTIONS },
      position: p2,
    },
    { id: startDate, databaseId: sprints, name: "Start date", type: "date", config: {}, position: p3 },
    { databaseId: sprints, name: "End date", type: "date", config: {}, position: p4 },
  ]);
  await tx.insert(databaseView).values([
    {
      databaseId: tasks,
      name: "Current sprint",
      type: "board",
      config: {
        groupBy: status,
        filters: [{ id: "current", propertyId: sprint, operator: "contains", value: CURRENT_SPRINT }],
      },
      position: p1,
    },
    {
      databaseId: tasks,
      name: "Backlog",
      type: "table",
      config: { filters: [{ id: "backlog", propertyId: sprint, operator: "is_empty" }] },
      position: p2,
    },
    { databaseId: tasks, name: "All tasks", type: "table", config: {}, position: p3 },
    {
      databaseId: sprints,
      name: "All sprints",
      type: "table",
      config: { sorts: [{ propertyId: startDate, direction: "asc" }] },
      position: p1,
    },
  ]);
  return [tasks, sprints];
}
