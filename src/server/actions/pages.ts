"use server";
import { and, asc, desc, eq, inArray, isNotNull, isNull, ne, sql } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/lib/db";
import {
  databaseProperty,
  databaseView,
  favorite,
  page,
  pageDoc,
  workspace,
  workspaceMember,
  type Page,
} from "@/lib/db/schema";
import type { Filter } from "@/lib/database-engine";
import { positionAfter, positionBetween } from "@/lib/ordering";
import { reportRefusal } from "@/lib/refusal";
import { ForbiddenError, requirePage, requireUser, requireWorkspace } from "../dal";
import { afterRestore, checkArchive, checkMove, features, valuesForCopy, valuesForNew } from "../features";
import { patchProperties } from "../row-properties";
import { ancestors, subtreeIds } from "../tree";
import { createDatabaseSchema } from "../database-schema";

export type SidebarPage = Pick<Page, "id" | "parentId" | "parentKind" | "kind" | "title" | "icon" | "position">;

/** Sidebar data: user workspaces, page tree, favorites. */
export async function getSidebar(workspaceId: string) {
  const { user, role } = await requireWorkspace(workspaceId);
  const [workspaces, pages, favs, [ws]] = await Promise.all([
    db
      .select({ id: workspace.id, name: workspace.name, icon: workspace.icon, role: workspaceMember.role })
      .from(workspaceMember)
      .innerJoin(workspace, eq(workspace.id, workspaceMember.workspaceId))
      .where(eq(workspaceMember.userId, user.id))
      .orderBy(asc(workspace.createdAt)),
    db
      .select({
        id: page.id,
        parentId: page.parentId,
        parentKind: page.parentKind,
        kind: page.kind,
        title: page.title,
        icon: page.icon,
        position: page.position,
      })
      .from(page)
      .where(and(eq(page.workspaceId, workspaceId), isNull(page.archivedAt), ne(page.parentKind, "database")))
      .orderBy(asc(page.position)),
    db
      .select({ pageId: favorite.pageId })
      .from(favorite)
      .innerJoin(page, eq(page.id, favorite.pageId))
      .where(and(eq(favorite.userId, user.id), eq(page.workspaceId, workspaceId), isNull(page.archivedAt)))
      .orderBy(asc(favorite.position)),
    db.select({ features: workspace.features }).from(workspace).where(eq(workspace.id, workspaceId)),
  ]);
  return {
    user: { id: user.id, name: user.name, email: user.email, image: user.image ?? null },
    role,
    workspaces,
    pages: pages as SidebarPage[],
    favorites: favs.map((f) => f.pageId),
    hasMarketplace: features.length > 0,
    /** Keys of the marketplace features enabled in the workspace. */
    enabledFeatures: features.map((f) => f.manifest.key).filter((key) => ws?.features[key] === true),
  };
}

export async function getPageDetail(pageId: string) {
  const { user, page: p, role } = await requirePage(pageId);
  const [crumbs, fav, editor] = await Promise.all([
    ancestors(pageId),
    db
      .select()
      .from(favorite)
      .where(and(eq(favorite.userId, user.id), eq(favorite.pageId, pageId))),
    p.lastEditedBy
      ? db.query.user.findFirst({ where: (u, { eq }) => eq(u.id, p.lastEditedBy!), columns: { name: true } })
      : null,
  ]);
  return {
    page: p,
    breadcrumb: crumbs,
    isFavorite: fav.length > 0,
    canEdit: role !== "viewer",
    lastEditedByName: editor?.name ?? null,
  };
}

const createSchema = z.object({
  workspaceId: z.uuid(),
  parentId: z.uuid().nullish(),
  kind: z.enum(["page", "database"]).default("page"),
  title: z.string().max(500).optional(),
  icon: z.string().max(32).nullish(),
  /** Insert after this sibling page (otherwise last). */
  afterId: z.uuid().nullish(),
});

export async function createPage(input: z.input<typeof createSchema>) {
  const data = createSchema.parse(input);
  const { user } = await requireWorkspace(data.workspaceId, "edit");
  let parentKind: "workspace" | "page" | "database" = "workspace";
  if (data.parentId) {
    const { page: parent } = await requirePage(data.parentId, "edit");
    if (parent.workspaceId !== data.workspaceId) throw new ForbiddenError();
    parentKind = parent.kind === "database" ? "database" : "page";
  }
  const siblings = await db
    .select({ id: page.id, position: page.position })
    .from(page)
    .where(
      and(
        eq(page.workspaceId, data.workspaceId),
        data.parentId ? eq(page.parentId, data.parentId) : isNull(page.parentId),
      ),
    )
    .orderBy(asc(page.position));
  let position: string;
  const idx = data.afterId ? siblings.findIndex((s) => s.id === data.afterId) : -1;
  if (idx >= 0) position = positionBetween(siblings[idx].position, siblings[idx + 1]?.position ?? null);
  else position = positionAfter(siblings.at(-1)?.position);

  const properties = parentKind === "database" ? await valuesForNewRow(data.parentId!) : {};
  const [created] = await db
    .insert(page)
    .values({
      workspaceId: data.workspaceId,
      parentId: data.parentId ?? null,
      parentKind,
      kind: data.kind,
      title: data.title ?? "",
      icon: data.icon ?? null,
      properties,
      position,
      createdBy: user.id,
      lastEditedBy: user.id,
    })
    .returning();
  if (data.kind === "database") await createDatabaseSchema(created.id);
  return created;
}

/** Values that a page receives when it becomes a row of the database. */
async function valuesForNewRow(databaseId: string) {
  const props = await db.select().from(databaseProperty).where(eq(databaseProperty.databaseId, databaseId));
  return valuesForNew(databaseId, props);
}

const updateSchema = z.object({
  title: z.string().max(2000).optional(),
  icon: z.string().max(32).nullable().optional(),
  coverUrl: z.string().max(2000).nullable().optional(),
  fullWidth: z.boolean().optional(),
});

export async function updatePage(pageId: string, patch: z.input<typeof updateSchema>) {
  const data = updateSchema.parse(patch);
  const { user } = await requirePage(pageId, "edit");
  const [updated] = await db
    .update(page)
    .set({
      ...(data.title !== undefined && { title: data.title }),
      ...(data.icon !== undefined && { icon: data.icon }),
      ...(data.coverUrl !== undefined && { coverUrl: data.coverUrl }),
      ...(data.fullWidth !== undefined && { fullWidth: data.fullWidth ? "1" : "0" }),
      lastEditedBy: user.id,
      updatedAt: new Date(),
    })
    .where(eq(page.id, pageId))
    .returning();
  return updated;
}

/** Moves a page (reorder or parent change). Rejects cycles. */
export async function movePage(
  pageId: string,
  target: { parentId: string | null; beforeId?: string | null; afterId?: string | null },
) {
  const { page: p } = await requirePage(pageId, "edit");
  let parentKind: "workspace" | "page" | "database" = "workspace";
  if (target.parentId) {
    const { page: parent } = await requirePage(target.parentId, "edit");
    if (parent.workspaceId !== p.workspaceId) throw new ForbiddenError();
    const sub = await subtreeIds(pageId);
    if (sub.includes(target.parentId)) throw new Error("Cannot move a page into itself");
    parentKind = parent.kind === "database" ? "database" : "page";
  }
  const siblings = await db
    .select({ id: page.id, position: page.position })
    .from(page)
    .where(
      and(
        eq(page.workspaceId, p.workspaceId),
        target.parentId ? eq(page.parentId, target.parentId) : isNull(page.parentId),
        ne(page.id, pageId),
      ),
    )
    .orderBy(asc(page.position));
  let position: string;
  if (target.beforeId) {
    const i = siblings.findIndex((s) => s.id === target.beforeId);
    position = positionBetween(i > 0 ? siblings[i - 1].position : null, siblings[i]?.position ?? null);
  } else if (target.afterId) {
    const i = siblings.findIndex((s) => s.id === target.afterId);
    position = positionBetween(siblings[i]?.position ?? null, siblings[i + 1]?.position ?? null);
  } else {
    position = positionAfter(siblings.at(-1)?.position);
  }
  const entersDatabase = parentKind === "database" && target.parentId !== p.parentId;
  const values = entersDatabase ? await valuesForNewRow(target.parentId!) : {};
  return reportRefusal(() =>
    db.transaction(async (tx) => {
      if (p.parentKind === "database" && p.parentId && p.parentId !== target.parentId)
        await checkMove(tx, p.parentId, p);
      await tx
        .update(page)
        .set({
          parentId: target.parentId,
          parentKind,
          position,
          ...(entersDatabase && { properties: patchProperties(values) }),
          updatedAt: new Date(),
        })
        .where(eq(page.id, pageId));
    }),
  );
}

export async function archivePage(pageId: string) {
  await requirePage(pageId, "edit");
  const ids = await subtreeIds(pageId);
  const now = new Date();
  return reportRefusal(() =>
    db.transaction(async (tx) => {
      await checkArchive(tx, [pageId]);
      await tx
        .update(page)
        .set({ archivedAt: now })
        .where(and(inArray(page.id, ids), isNull(page.archivedAt)));
    }),
  );
}

export async function restorePage(pageId: string) {
  const { page: p } = await requirePage(pageId, "edit");
  const ids = await subtreeIds(pageId);
  await db.transaction(async (tx) => {
    // Restores the page and descendants archived at the same time.
    const restored = await tx
      .update(page)
      .set({ archivedAt: null })
      .where(and(inArray(page.id, ids), p.archivedAt ? eq(page.archivedAt, p.archivedAt) : sql`true`))
      .returning({ id: page.id });
    // If the parent is still in trash, move the page to the root.
    if (p.parentId) {
      const [parent] = await tx.select({ archivedAt: page.archivedAt }).from(page).where(eq(page.id, p.parentId));
      if (!parent || parent.archivedAt) {
        await tx.update(page).set({ parentId: null, parentKind: "workspace" }).where(eq(page.id, pageId));
      }
    }
    await afterRestore(
      tx,
      restored.map((r) => r.id),
    );
  });
}

export async function deletePagePermanently(pageId: string) {
  const { page: p } = await requirePage(pageId, "edit");
  const ids = await subtreeIds(pageId);
  return reportRefusal(() =>
    db.transaction(async (tx) => {
      if (!p.archivedAt) await checkArchive(tx, [pageId]);
      await tx.delete(page).where(inArray(page.id, ids));
    }),
  );
}

export async function getTrash(workspaceId: string) {
  await requireWorkspace(workspaceId);
  // Only archived roots (parent not archived at the same time).
  return db.execute<{
    id: string;
    title: string;
    icon: string | null;
    kind: string;
    archived_at: Date;
    parent_title: string | null;
  }>(sql`
    SELECT p.id, p.title, p.icon, p.kind, p.archived_at, pp.title AS parent_title
    FROM page p LEFT JOIN page pp ON pp.id = p.parent_id
    WHERE p.workspace_id = ${workspaceId} AND p.archived_at IS NOT NULL
      AND (pp.id IS NULL OR pp.archived_at IS NULL OR pp.archived_at <> p.archived_at)
    ORDER BY p.archived_at DESC LIMIT 200`);
}

export async function toggleFavorite(pageId: string) {
  const { user } = await requirePage(pageId);
  const existing = await db
    .select()
    .from(favorite)
    .where(and(eq(favorite.userId, user.id), eq(favorite.pageId, pageId)));
  if (existing.length) {
    await db.delete(favorite).where(and(eq(favorite.userId, user.id), eq(favorite.pageId, pageId)));
    return false;
  }
  const [last] = await db
    .select({ position: favorite.position })
    .from(favorite)
    .where(eq(favorite.userId, user.id))
    .orderBy(desc(favorite.position))
    .limit(1);
  await db.insert(favorite).values({ userId: user.id, pageId, position: positionAfter(last?.position) });
  return true;
}

export async function duplicatePage(pageId: string) {
  const { user, page: src } = await requirePage(pageId, "edit");
  const siblings = await db
    .select({ id: page.id, position: page.position })
    .from(page)
    .where(
      and(
        eq(page.workspaceId, src.workspaceId),
        src.parentId ? eq(page.parentId, src.parentId) : isNull(page.parentId),
      ),
    )
    .orderBy(asc(page.position));
  const i = siblings.findIndex((s) => s.id === pageId);
  const overrides = src.parentKind === "database" && src.parentId ? await valuesForCopy(src.parentId, src) : {};
  const [copy] = await db
    .insert(page)
    .values({
      workspaceId: src.workspaceId,
      parentId: src.parentId,
      parentKind: src.parentKind,
      kind: src.kind,
      title: src.title ? `${src.title} (copie)` : "",
      icon: src.icon,
      coverUrl: src.coverUrl,
      properties: { ...src.properties, ...overrides },
      fullWidth: src.fullWidth,
      position: positionBetween(src.position, siblings[i + 1]?.position ?? null),
      createdBy: user.id,
      lastEditedBy: user.id,
    })
    .returning();
  const [doc] = await db.select().from(pageDoc).where(eq(pageDoc.pageId, pageId));
  if (doc) await db.insert(pageDoc).values({ pageId: copy.id, state: doc.state, plaintext: doc.plaintext });
  if (src.kind === "database") {
    const props = await db.select().from(databaseProperty).where(eq(databaseProperty.databaseId, pageId));
    const idMap = new Map<string, string>();
    for (const prop of props) {
      // The copy is an ordinary database: no feature manages it.
      const config = { ...prop.config };
      delete config.systemKey;
      const [np] = await db
        .insert(databaseProperty)
        .values({ databaseId: copy.id, name: prop.name, type: prop.type, config, position: prop.position })
        .returning();
      idMap.set(prop.id, np.id);
    }
    const remap = <T>(rec: Record<string, T>) =>
      Object.fromEntries(Object.entries(rec).map(([k, v]) => [idMap.get(k) ?? k, v]));
    // `$name` values are provided by the feature: they mean nothing in an ordinary database.
    const managed = new Set(props.filter((p) => p.config.systemKey).map((p) => p.id));
    const isDynamic = (f: Filter) =>
      managed.has(f.propertyId) && typeof f.value === "string" && f.value.startsWith("$");
    const views = await db.select().from(databaseView).where(eq(databaseView.databaseId, pageId));
    for (const v of views) {
      const c = v.config;
      await db.insert(databaseView).values({
        databaseId: copy.id,
        name: v.name,
        type: v.type,
        position: v.position,
        config: {
          ...c,
          filters: c.filters
            ?.filter((f) => !isDynamic(f))
            .map((f) => ({ ...f, propertyId: idMap.get(f.propertyId) ?? f.propertyId })),
          sorts: c.sorts?.map((s) => ({ ...s, propertyId: idMap.get(s.propertyId) ?? s.propertyId })),
          groupBy: c.groupBy ? (idMap.get(c.groupBy) ?? null) : null,
          hiddenProperties: c.hiddenProperties?.map((id) => idMap.get(id) ?? id),
          propertyOrder: c.propertyOrder?.map((id) => idMap.get(id) ?? id),
          widths: c.widths ? remap(c.widths) : undefined,
          datePropertyId: c.datePropertyId ? (idMap.get(c.datePropertyId) ?? null) : null,
        },
      });
    }
    const rows = await db
      .select()
      .from(page)
      .where(and(eq(page.parentId, pageId), eq(page.parentKind, "database"), isNull(page.archivedAt)));
    for (const r of rows) {
      await db.insert(page).values({
        workspaceId: r.workspaceId,
        parentId: copy.id,
        parentKind: "database",
        kind: r.kind,
        title: r.title,
        icon: r.icon,
        properties: remap(r.properties),
        position: r.position,
        createdBy: user.id,
        lastEditedBy: user.id,
      });
    }
  }
  return copy;
}

/** Full-text search (title + content) in the workspace. */
export async function searchPages(workspaceId: string, query: string) {
  await requireWorkspace(workspaceId);
  const q = query.trim();
  if (!q) {
    return db
      .select({ id: page.id, title: page.title, icon: page.icon, kind: page.kind, snippet: sql<string>`''` })
      .from(page)
      .where(and(eq(page.workspaceId, workspaceId), isNull(page.archivedAt)))
      .orderBy(desc(page.updatedAt))
      .limit(8);
  }
  const like = `%${q.replace(/[%_\\]/g, "\\$&")}%`;
  const rows = await db.execute<{ id: string; title: string; icon: string | null; kind: string; snippet: string }>(sql`
    SELECT p.id, p.title, p.icon, p.kind,
      COALESCE(ts_headline('simple', d.plaintext, websearch_to_tsquery('simple', ${q}),
        'MaxWords=18, MinWords=6, StartSel=<<, StopSel=>>'), '') AS snippet
    FROM page p LEFT JOIN page_doc d ON d.page_id = p.id
    WHERE p.workspace_id = ${workspaceId} AND p.archived_at IS NULL
      AND (
        p.title ILIKE ${like}
        OR to_tsvector('simple', p.title || ' ' || COALESCE(d.plaintext, '')) @@ websearch_to_tsquery('simple', ${q})
      )
    ORDER BY (p.title ILIKE ${like}) DESC,
      ts_rank(to_tsvector('simple', p.title || ' ' || COALESCE(d.plaintext, '')), websearch_to_tsquery('simple', ${q})) DESC,
      p.updated_at DESC
    LIMIT 20`);
  return [...rows];
}

/** Home page: first root page of the user's first workspace. */
export async function getHomeTarget() {
  const user = await requireUser();
  const [m] = await db
    .select({ workspaceId: workspaceMember.workspaceId })
    .from(workspaceMember)
    .innerJoin(workspace, eq(workspace.id, workspaceMember.workspaceId))
    .where(eq(workspaceMember.userId, user.id))
    .orderBy(asc(workspace.createdAt))
    .limit(1);
  if (!m) return null;
  const [first] = await db
    .select({ id: page.id })
    .from(page)
    .where(and(eq(page.workspaceId, m.workspaceId), isNull(page.parentId), isNull(page.archivedAt)))
    .orderBy(asc(page.position))
    .limit(1);
  return { workspaceId: m.workspaceId, pageId: first?.id ?? null };
}

export async function getArchivedCount(workspaceId: string) {
  await requireWorkspace(workspaceId);
  const [r] = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(page)
    .where(and(eq(page.workspaceId, workspaceId), isNotNull(page.archivedAt)));
  return r.n;
}
