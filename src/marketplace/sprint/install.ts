import "server-only";
import { randomUUID } from "node:crypto";
import { defaultStatusOptions, type SelectOption } from "@/lib/database-engine";
import type { Tx } from "@/lib/db";
import { databaseProperty, databaseView, page } from "@/lib/db/schema";
import { positionsAfter } from "@/lib/ordering";
import { writeDatabasesPage } from "@/server/page-content";
import { nextRootPosition } from "@/server/tree";
import { CURRENT_SPRINT, KEYS, STATE } from "./keys";

const STATE_OPTIONS: SelectOption[] = [
  { id: STATE.planned, name: "Planned", color: "gray" },
  { id: STATE.current, name: "Current", color: "blue" },
  { id: STATE.closed, name: "Closed", color: "green", done: true },
];

/** Creates a page with the two databases, « Tasks » and « Sprints ». Returns the page. */
export async function install(tx: Tx, { workspaceId, userId }: { workspaceId: string; userId: string }) {
  const [home, tasks, sprints] = [randomUUID(), randomUUID(), randomUUID()];
  const [status, sprint, startDate] = [randomUUID(), randomUUID(), randomUUID()];
  const author = { workspaceId, createdBy: userId, lastEditedBy: userId };
  const [p1, p2, p3, p4] = positionsAfter(null, 4);

  await tx.insert(page).values([
    { id: home, ...author, title: "Sprints", icon: "🏃", position: await nextRootPosition(tx, workspaceId) },
    { id: tasks, ...author, parentId: home, parentKind: "page", kind: "database", title: "Tasks", position: p1 },
    { id: sprints, ...author, parentId: home, parentKind: "page", kind: "database", title: "Sprints", position: p2 },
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
  await writeDatabasesPage(tx, home, [tasks, sprints]);
  return home;
}
