import "server-only";
import { and, eq, inArray, sql } from "drizzle-orm";
import type { DynamicFilterValues, PropertyDef, PropertyValue } from "@/lib/database-engine";
import { db, type DB, type Tx } from "@/lib/db";
import { databaseProperty, page, workspace } from "@/lib/db/schema";
import { features } from "@/marketplace/registry.server";
import type { Feature, ManagedDatabase, ManagedRow } from "@/marketplace/types";

export { features };

export function findFeature(key: string): Feature | undefined {
  return features.find((f) => f.manifest.key === key);
}

/**
 * Page of an installed feature: the one that holds its first database, or the database itself.
 * When everything is in the trash, `archived` is true and `id` is the page to restore.
 */
export async function findInstalled(
  conn: DB | Tx,
  workspaceId: string,
  key: string,
): Promise<{ id: string; archived: boolean } | null> {
  const [found] = await conn.execute<{ id: string; archived: boolean }>(sql`
    SELECT
      CASE WHEN parent.id IS NOT NULL AND (d.archived_at IS NULL OR parent.archived_at IS NOT NULL)
        THEN parent.id ELSE d.id END AS id,
      d.archived_at IS NOT NULL AS archived
    FROM page d LEFT JOIN page parent ON parent.id = d.parent_id
    WHERE d.workspace_id = ${workspaceId} AND EXISTS (
      SELECT 1 FROM database_property p
      WHERE p.database_id = d.id AND starts_with(p.config->>'systemKey', ${`${key}.`}))
    ORDER BY d.archived_at IS NOT NULL, d.created_at, d.id
    LIMIT 1`);
  return found ? { id: found.id, archived: found.archived } : null;
}

type Property = Pick<PropertyDef, "id" | "name" | "type" | "config">;

/** The feature that manages a database, from its properties. */
function managerOf(databaseId: string, props: Property[]): { feature: Feature; database: ManagedDatabase } | null {
  const managed = props.filter((p) => p.config.systemKey);
  const feature = features.find((f) => managed.some((p) => p.config.systemKey!.startsWith(`${f.manifest.key}.`)));
  if (!feature) return null;
  return {
    feature,
    database: { id: databaseId, properties: Object.fromEntries(managed.map((p) => [p.config.systemKey!, p])) },
  };
}

async function loadManager(conn: DB | Tx, databaseId: string) {
  return managerOf(
    databaseId,
    await conn.select().from(databaseProperty).where(eq(databaseProperty.databaseId, databaseId)),
  );
}

/** True when only the feature's own actions may write this property. */
export function isReadOnly(prop: { config: PropertyDef["config"] }): boolean {
  const key = prop.config.systemKey;
  return Boolean(key && features.some((f) => f.readOnlyKeys?.includes(key)));
}

/** Calls `apply` for each managed database that holds some of the given pages. */
async function forEachManaged(
  tx: Tx,
  pageIds: string[],
  apply: (feature: Feature, database: ManagedDatabase, rows: ManagedRow[]) => Promise<void> | undefined,
) {
  const rows = await tx
    .select({ id: page.id, properties: page.properties, databaseId: page.parentId })
    .from(page)
    .where(and(inArray(page.id, pageIds), eq(page.parentKind, "database")));
  const byDatabase = Map.groupBy(rows, (r) => r.databaseId!);
  for (const [databaseId, group] of byDatabase) {
    const m = await loadManager(tx, databaseId);
    if (m) await apply(m.feature, m.database, group.map(toManagedRow));
  }
}

/** To call in the transaction that archives or deletes database rows. */
export async function checkArchive(tx: Tx, rowIds: string[]) {
  await forEachManaged(tx, rowIds, (feature, database, rows) => feature.beforeArchive?.(tx, database, rows));
}

/** To call in the transaction that restores pages, once they are out of the trash. */
export async function afterRestore(tx: Tx, pageIds: string[]) {
  await forEachManaged(tx, pageIds, (feature, database, rows) => feature.onRestore?.(tx, database, rows));
}

/** To call in the transaction that moves a row out of its database. */
export async function checkMove(tx: Tx, databaseId: string, row: ManagedRow) {
  const m = await loadManager(tx, databaseId);
  await m?.feature.beforeMove?.(tx, m.database, toManagedRow(row));
}

export function valuesForNew(databaseId: string, props: Property[]): Record<string, PropertyValue> {
  const m = managerOf(databaseId, props);
  return m?.feature.onCreate?.(m.database) ?? {};
}

export async function valuesForCopy(databaseId: string, row: ManagedRow): Promise<Record<string, PropertyValue>> {
  const m = await loadManager(db, databaseId);
  return m?.feature.onDuplicate?.(m.database, toManagedRow(row)) ?? {};
}

export async function filterValuesOf(databaseId: string, props: Property[]): Promise<DynamicFilterValues> {
  const m = managerOf(databaseId, props);
  return (await m?.feature.filterValues?.(db, m.database)) ?? {};
}

/** Key of the feature that manages the database, if the workspace has it enabled. */
export async function enabledFeatureOf(workspaceId: string, databaseId: string, props: Property[]) {
  const key = managerOf(databaseId, props)?.feature.manifest.key;
  if (!key) return null;
  const [ws] = await db.select({ features: workspace.features }).from(workspace).where(eq(workspace.id, workspaceId));
  return ws?.features[key] === true ? key : null;
}

function toManagedRow({ id, properties }: ManagedRow): ManagedRow {
  return { id, properties };
}
