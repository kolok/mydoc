import "server-only";
import { sql } from "drizzle-orm";
import { db } from "@/lib/db";

/** Identifiants de la page et de tous ses descendants (sous-pages, lignes de BDD...). */
export async function subtreeIds(rootId: string): Promise<string[]> {
  const rows = await db.execute<{ id: string }>(sql`
    WITH RECURSIVE t AS (
      SELECT id FROM page WHERE id = ${rootId}
      UNION ALL
      SELECT p.id FROM page p JOIN t ON p.parent_id = t.id
    ) SELECT id FROM t`);
  return rows.map((r) => r.id);
}

/** Ancêtres d'une page, de la racine vers le parent direct. */
export async function ancestors(pageId: string) {
  const rows = await db.execute<{ id: string; title: string; icon: string | null; kind: string; depth: number }>(sql`
    WITH RECURSIVE a AS (
      SELECT id, parent_id, title, icon, kind, 0 AS depth FROM page WHERE id = ${pageId}
      UNION ALL
      SELECT p.id, p.parent_id, p.title, p.icon, p.kind, a.depth + 1 FROM page p JOIN a ON p.id = a.parent_id
    ) SELECT id, title, icon, kind, depth FROM a WHERE depth > 0 ORDER BY depth DESC`);
  return rows.map((r) => ({ id: r.id, title: r.title, icon: r.icon, kind: r.kind as "page" | "database" }));
}
