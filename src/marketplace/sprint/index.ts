import "server-only";
import { inArray } from "drizzle-orm";
import type { DynamicFilterValues } from "@/lib/database-engine";
import type { Tx } from "@/lib/db";
import { page } from "@/lib/db/schema";
import { RefusalError } from "@/lib/refusal";
import type { Feature, ManagedDatabase, ManagedRow } from "../types";
import { countTasks, findCurrent, findStateProperty, lockSprints } from "./board";
import { install } from "./install";
import { CURRENT_SPRINT, KEYS, STATE } from "./keys";
import { whyKeep } from "./messages";

/** A sprint starts as « Planned », whether it is new or copied from another one. */
function planned(database: ManagedDatabase) {
  const state = database.properties[KEYS.sprintState];
  return state ? { [state.id]: STATE.planned } : {};
}

/** Refuses that sprints leave their database while tasks depend on them. */
async function checkLeaving(tx: Tx, database: ManagedDatabase, rows: ManagedRow[]) {
  const state = database.properties[KEYS.sprintState];
  if (!state) return;
  await lockSprints(tx, database.id);
  const current = new Set((await findCurrent(tx, database.id, state.id)).map((s) => s.id));
  const sprints = await tx
    .select({ id: page.id, title: page.title })
    .from(page)
    .where(
      inArray(
        page.id,
        rows.map((r) => r.id),
      ),
    );
  for (const { id, title } of sprints) {
    const { unfinished } = await countTasks(tx, database.id, [id]);
    const reason = whyKeep(title, current.has(id), unfinished);
    if (reason) throw new RefusalError(reason);
  }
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
  beforeArchive: checkLeaving,
  beforeMove: (tx, database, row) => checkLeaving(tx, database, [row]),

  async filterValues(db, database): Promise<DynamicFilterValues> {
    const sprintsId = database.properties[KEYS.taskSprint]?.config.relationDatabaseId;
    if (!sprintsId) return {};
    const stateId = await findStateProperty(db, sprintsId);
    const [current] = stateId ? await findCurrent(db, sprintsId, stateId) : [];
    return { [CURRENT_SPRINT]: { label: "Current sprint", value: current?.id ?? null } };
  },
};
