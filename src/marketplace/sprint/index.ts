import "server-only";
import { and, eq, isNull, sql } from "drizzle-orm";
import type { DynamicFilterValues } from "@/lib/database-engine";
import { databaseProperty, page } from "@/lib/db/schema";
import type { Feature, ManagedDatabase } from "../types";
import { install } from "./install";
import { CURRENT_SPRINT, KEYS, STATE } from "./keys";

/** A sprint starts as « Planned », whether it is new or copied from another one. */
function planned(database: ManagedDatabase) {
  const state = database.properties[KEYS.sprintState];
  return state ? { [state.id]: STATE.planned } : {};
}

export const sprint: Feature = {
  manifest: {
    key: "sprint",
    name: "Sprints",
    description: "Plan tasks in sprints, follow the current one on a board, and keep the rest in a backlog.",
    icon: "🏃",
    includes: ["Tasks database", "Sprints database"],
  },
  install,
  readOnlyKeys: [KEYS.sprintState],
  onCreate: planned,
  onDuplicate: planned,

  async filterValues(db, database): Promise<DynamicFilterValues> {
    const sprintsId = database.properties[KEYS.taskSprint]?.config.relationDatabaseId;
    if (!sprintsId) return {};
    const [current] = await db
      .select({ id: page.id })
      .from(page)
      .innerJoin(databaseProperty, eq(databaseProperty.databaseId, page.parentId))
      .where(
        and(
          eq(page.parentId, sprintsId),
          eq(page.parentKind, "database"),
          isNull(page.archivedAt),
          sql`${databaseProperty.config}->>'systemKey' = ${KEYS.sprintState}`,
          sql`${page.properties}->>${databaseProperty.id}::text = ${STATE.current}`,
        ),
      )
      .limit(1);
    return { [CURRENT_SPRINT]: { label: "Current sprint", value: current?.id ?? null } };
  },
};
