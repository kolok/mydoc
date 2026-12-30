import "server-only";
import { inArray } from "drizzle-orm";
import type { DynamicFilterValues } from "@/lib/database-engine";
import type { Tx } from "@/lib/db";
import { page } from "@/lib/db/schema";
import { RefusalError } from "@/lib/refusal";
import { patchProperties } from "@/server/row-properties";
import type { Feature, ManagedDatabase, ManagedRow } from "../types";
import { countTasks, doneOptionIds, findCurrent, findStateProperty, findUsableSprints, lockSprints } from "./board";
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

/**
 * Puts restored unfinished tasks back in the backlog when their sprint has gone meanwhile: they would otherwise be
 * in no visible sprint, nor in the backlog.
 */
async function backToBacklog(tx: Tx, database: ManagedDatabase, rows: ManagedRow[]) {
  const link = database.properties[KEYS.taskSprint];
  const sprintsId = link?.config.relationDatabaseId;
  if (!sprintsId) return;
  const status = database.properties[KEYS.taskStatus];
  const doneIds = doneOptionIds(status?.config);
  const sprintsOf = (task: ManagedRow) => (task.properties[link.id] as string[] | null | undefined) ?? [];
  const unfinished = rows.filter(
    (task) => sprintsOf(task).length > 0 && !(status && doneIds.includes(task.properties[status.id] as string)),
  );
  if (!unfinished.length) return;
  // Waits for a sprint that is being archived: it did not see these tasks.
  await lockSprints(tx, sprintsId);
  const usable = await findUsableSprints(tx, sprintsId, [...new Set(unfinished.flatMap(sprintsOf))]);
  const orphans = unfinished.filter((task) => !sprintsOf(task).some((id) => usable.has(id)));
  if (!orphans.length) return;
  await tx
    .update(page)
    .set({ properties: patchProperties({ [link.id]: null }) })
    .where(
      inArray(
        page.id,
        orphans.map((task) => task.id),
      ),
    );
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
  onRestore: backToBacklog,
  beforeMove: (tx, database, row) => checkLeaving(tx, database, [row]),

  async filterValues(db, database): Promise<DynamicFilterValues> {
    const sprintsId = database.properties[KEYS.taskSprint]?.config.relationDatabaseId;
    if (!sprintsId) return {};
    const stateId = await findStateProperty(db, sprintsId);
    const [current] = stateId ? await findCurrent(db, sprintsId, stateId) : [];
    return { [CURRENT_SPRINT]: { label: "Current sprint", value: current?.id ?? null } };
  },
};
