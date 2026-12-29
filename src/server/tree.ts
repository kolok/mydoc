import "server-only";
import { and, desc, eq, isNull, sql } from "drizzle-orm";
import { db, type Tx } from "@/lib/db";
import { page } from "@/lib/db/schema";
import { positionAfter } from "@/lib/ordering";

/** IDs of the page and all descendants (sub-pages, DB rows...). */
export async function subtreeIds(rootId: string): Promise<string[]> {
  const rows = await db.execute<{ id: string }>(sql`
    WITH RECURSIVE t AS (
      SELECT id FROM page WHERE id = ${rootId}
      UNION ALL
      SELECT p.id FROM page p JOIN t ON p.parent_id = t.id
    ) SELECT id FROM t`);
  return rows.map((r) => r.id);
}

/** Page ancestors, from root to direct parent. */
export async function ancestors(pageId: string) {
  const rows = await db.execute<{ id: string; title: string; icon: string | null; kind: string; depth: number }>(sql`
    WITH RECURSIVE a AS (
      SELECT id, parent_id, title, icon, kind, 0 AS depth FROM page WHERE id = ${pageId}
      UNION ALL
      SELECT p.id, p.parent_id, p.title, p.icon, p.kind, a.depth + 1 FROM page p JOIN a ON p.id = a.parent_id
    ) SELECT id, title, icon, kind, depth FROM a WHERE depth > 0 ORDER BY depth DESC`);
  return rows.map((r) => ({ id: r.id, title: r.title, icon: r.icon, kind: r.kind as "page" | "database" }));
}

/** Position of a new page after the last child of `parentId` (null: at the root of the workspace). */
export async function nextPosition(tx: Tx, workspaceId: string, parentId: string | null) {
  const [last] = await tx
    .select({ position: page.position })
    .from(page)
    .where(and(eq(page.workspaceId, workspaceId), parentId ? eq(page.parentId, parentId) : isNull(page.parentId)))
    .orderBy(desc(page.position))
    .limit(1);
  return positionAfter(last?.position);
}
