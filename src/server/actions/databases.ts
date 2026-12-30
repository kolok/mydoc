"use server";
import { and, asc, eq, inArray, isNull } from "drizzle-orm";
import { z } from "zod";
import {
  coerceValue,
  copyPropertyName,
  defaultStatusOptions,
  insertAfter,
  mergeConfig,
  OPTION_COLORS,
  PROPERTY_TYPES,
  sanitizeProperties,
  VIEW_TYPES,
  type PropertyConfig,
  type PropertyDef,
  type PropertyValue,
  type Row,
  type ViewConfig,
} from "@/lib/database-engine";
import { db } from "@/lib/db";
import { databaseProperty, databaseView, page, user, workspaceMember } from "@/lib/db/schema";
import { positionAfter, positionBetween } from "@/lib/ordering";
import { reportRefusal } from "@/lib/refusal";
import { ForbiddenError, requirePage } from "../dal";
import { checkArchive, enabledFeatureOf, filterValuesOf, isReadOnly, valuesForNew } from "../features";
import { patchProperties } from "../row-properties";

async function requireDatabase(databaseId: string, access: "read" | "edit" = "read") {
  const res = await requirePage(databaseId, access);
  if (res.page.kind !== "database") throw new ForbiddenError("Not a database");
  return res;
}

async function requireProperty(propertyId: string, access: "read" | "edit" = "edit") {
  const [prop] = await db.select().from(databaseProperty).where(eq(databaseProperty.id, propertyId));
  if (!prop) throw new ForbiddenError("Property not found");
  await requireDatabase(prop.databaseId, access);
  return prop;
}

async function requireView(viewId: string, access: "read" | "edit" = "edit") {
  const [view] = await db.select().from(databaseView).where(eq(databaseView.id, viewId));
  if (!view) throw new ForbiddenError("View not found");
  await requireDatabase(view.databaseId, access);
  return view;
}

async function requireRow(rowId: string, access: "read" | "edit" = "edit") {
  const res = await requirePage(rowId, access);
  if (res.page.parentKind !== "database" || !res.page.parentId) throw new ForbiddenError("Not a database row");
  return res;
}

export type DatabaseData = Awaited<ReturnType<typeof getDatabase>>;

export async function getDatabase(databaseId: string) {
  const { page: dbPage, role } = await requireDatabase(databaseId);
  const [props, views, rows, members] = await Promise.all([
    db
      .select()
      .from(databaseProperty)
      .where(eq(databaseProperty.databaseId, databaseId))
      .orderBy(asc(databaseProperty.position)),
    db.select().from(databaseView).where(eq(databaseView.databaseId, databaseId)).orderBy(asc(databaseView.position)),
    db
      .select()
      .from(page)
      .where(and(eq(page.parentId, databaseId), eq(page.parentKind, "database"), isNull(page.archivedAt)))
      .orderBy(asc(page.position)),
    db
      .select({ id: user.id, name: user.name, image: user.image })
      .from(workspaceMember)
      .innerJoin(user, eq(user.id, workspaceMember.userId))
      .where(eq(workspaceMember.workspaceId, dbPage.workspaceId)),
  ]);
  return {
    database: { id: dbPage.id, title: dbPage.title, icon: dbPage.icon, workspaceId: dbPage.workspaceId },
    properties: props.map((p) => ({
      id: p.id,
      name: p.name,
      type: p.type,
      config: p.config,
      readOnly: isReadOnly(p),
      position: p.position,
    })) as (PropertyDef & { position: string })[],
    views: views.map((v) => ({ id: v.id, name: v.name, type: v.type, config: v.config, position: v.position })),
    rows: rows.map((r): Row => ({
      id: r.id,
      title: r.title,
      icon: r.icon,
      coverUrl: r.coverUrl,
      properties: r.properties,
      createdAt: r.createdAt.toISOString(),
      updatedAt: r.updatedAt.toISOString(),
      createdBy: r.createdBy,
      lastEditedBy: r.lastEditedBy,
      position: r.position,
    })),
    members,
    /** `$name` relation filter values, provided by the feature that manages the database. */
    filterValues: await filterValuesOf(databaseId, props),
    /** Key of the feature that manages the database, while it is enabled. */
    feature: await enabledFeatureOf(dbPage.workspaceId, databaseId, props),
    canEdit: role !== "viewer",
  };
}

// ---------- Properties ----------

const optionSchema = z.object({
  id: z.string().min(1),
  name: z.string().max(200),
  color: z.enum(OPTION_COLORS),
  done: z.boolean().optional(),
});
// `relationLimit` and `systemKey` are left out on purpose: only the server sets them (see `mergeConfig`).
const configSchema: z.ZodType<PropertyConfig> = z.object({
  options: z.array(optionSchema).optional(),
  numberFormat: z.enum(["number", "percent", "euro", "dollar"]).optional(),
  relationDatabaseId: z.uuid().optional(),
});

export async function addProperty(databaseId: string, input: { name: string; type: (typeof PROPERTY_TYPES)[number] }) {
  const data = z.object({ name: z.string().min(1).max(200), type: z.enum(PROPERTY_TYPES) }).parse(input);
  if (data.type === "title") throw new Error("A database has only one title property");
  await requireDatabase(databaseId, "edit");
  const all = await db
    .select({ position: databaseProperty.position })
    .from(databaseProperty)
    .where(eq(databaseProperty.databaseId, databaseId))
    .orderBy(asc(databaseProperty.position));
  const maxPos = all.at(-1)?.position;
  const config: PropertyConfig =
    data.type === "status"
      ? {
          options: defaultStatusOptions(),
        }
      : ["select", "multi_select"].includes(data.type)
        ? { options: [] }
        : {};
  const [prop] = await db
    .insert(databaseProperty)
    .values({ databaseId, name: data.name, type: data.type, config, position: positionAfter(maxPos) })
    .returning();
  return prop;
}

export async function updateProperty(
  propertyId: string,
  patch: { name?: string; type?: (typeof PROPERTY_TYPES)[number]; config?: PropertyConfig },
) {
  const data = z
    .object({
      name: z.string().min(1).max(200).optional(),
      type: z.enum(PROPERTY_TYPES).optional(),
      config: configSchema.optional(),
    })
    .parse(patch);
  const prop = await requireProperty(propertyId);
  if (prop.type === "title" && data.type && data.type !== "title")
    throw new Error("The title property cannot change type");
  if (data.type === "title" && prop.type !== "title") throw new Error("A database has only one title property");

  if (data.type && data.type !== prop.type) assertNotManaged(prop, "change type");

  if (data.config && isReadOnly(prop)) assertNotManaged(prop, "be reconfigured");

  let config = data.config ? mergeConfig(prop.config, data.config) : prop.config;
  if (data.type && data.type !== prop.type) {
    // Conversion: text → select creates options from existing values.
    const rows = await db
      .select({ id: page.id, properties: page.properties })
      .from(page)
      .where(and(eq(page.parentId, prop.databaseId), eq(page.parentKind, "database")));
    if (
      ["select", "multi_select", "status"].includes(data.type) &&
      !["select", "multi_select", "status"].includes(prop.type)
    ) {
      const names = new Set<string>();
      for (const r of rows) {
        const v = r.properties[propertyId];
        if (typeof v === "string" && v.trim()) v.split(",").forEach((n) => names.add(n.trim()));
      }
      const options = [...names].slice(0, 100).map((name, i) => ({
        id: `o${i}${Math.random().toString(36).slice(2, 7)}`,
        name,
        color: OPTION_COLORS[(i % (OPTION_COLORS.length - 1)) + 1],
      }));
      config = { ...config, options };
      const byName = new Map(options.map((o) => [o.name, o.id]));
      for (const r of rows) {
        const v = r.properties[propertyId];
        if (typeof v !== "string") continue;
        const ids = v
          .split(",")
          .map((n) => byName.get(n.trim()))
          .filter(Boolean) as string[];
        const nv: PropertyValue = data.type === "multi_select" ? ids : (ids[0] ?? null);
        await db
          .update(page)
          .set({ properties: patchProperties({ [propertyId]: nv }) })
          .where(eq(page.id, r.id));
      }
    } else {
      const target: PropertyDef = { id: propertyId, name: prop.name, type: data.type, config };
      const from: PropertyDef = { id: propertyId, name: prop.name, type: prop.type, config: prop.config };
      for (const r of rows) {
        let v = r.properties[propertyId] ?? null;
        // select → text: keep the option label.
        if (["select", "multi_select", "status"].includes(prop.type) && ["text", "url", "email"].includes(data.type)) {
          const ids = Array.isArray(v) ? v : typeof v === "string" ? [v] : [];
          v = ids
            .map((id) => from.config.options?.find((o) => o.id === id)?.name)
            .filter(Boolean)
            .join(", ");
        }
        const nv = coerceValue(v, target);
        await db
          .update(page)
          .set({ properties: patchProperties({ [propertyId]: nv }) })
          .where(eq(page.id, r.id));
      }
    }
  }
  const [updated] = await db
    .update(databaseProperty)
    .set({ ...(data.name && { name: data.name }), ...(data.type && { type: data.type }), config })
    .where(eq(databaseProperty.id, propertyId))
    .returning();
  return updated;
}

/** Properties managed by a feature can be renamed and restyled, but must keep existing with the same type. */
function assertNotManaged(prop: { name: string; config: PropertyConfig }, action: string) {
  if (prop.config.systemKey)
    throw new Error(`The property “${prop.name}” is managed by a feature and cannot ${action}`);
}

/** Duplicates a property (type, config and every row value), placed right after the original. */
export async function duplicateProperty(propertyId: string) {
  const prop = await requireProperty(z.uuid().parse(propertyId));
  if (prop.type === "title") throw new Error("The title property cannot be duplicated");
  assertNotManaged(prop, "be duplicated");
  const siblings = await db
    .select({ id: databaseProperty.id, name: databaseProperty.name, position: databaseProperty.position })
    .from(databaseProperty)
    .where(eq(databaseProperty.databaseId, prop.databaseId))
    .orderBy(asc(databaseProperty.position));
  const i = siblings.findIndex((s) => s.id === prop.id);
  const position = positionBetween(prop.position, siblings[i + 1]?.position ?? null);
  const name = copyPropertyName(
    prop.name,
    siblings.map((s) => s.name),
  ).slice(0, 200);

  return db.transaction(async (tx) => {
    const [copy] = await tx
      .insert(databaseProperty)
      .values({ databaseId: prop.databaseId, name, type: prop.type, config: prop.config, position })
      .returning();
    const rows = await tx
      .select({ id: page.id, properties: page.properties })
      .from(page)
      .where(and(eq(page.parentId, prop.databaseId), eq(page.parentKind, "database")));
    for (const r of rows) {
      if (!(prop.id in r.properties)) continue;
      await tx
        .update(page)
        .set({ properties: patchProperties({ [copy.id]: r.properties[prop.id] }) })
        .where(eq(page.id, r.id));
    }
    // Keep the copy next to the original in views with an explicit order / hidden list.
    const views = await tx.select().from(databaseView).where(eq(databaseView.databaseId, prop.databaseId));
    for (const v of views) {
      const order = v.config.propertyOrder;
      const hidden = v.config.hiddenProperties;
      if (!order?.includes(prop.id) && !hidden?.includes(prop.id)) continue;
      await tx
        .update(databaseView)
        .set({
          config: {
            ...v.config,
            ...(order?.includes(prop.id) && { propertyOrder: insertAfter(order, prop.id, copy.id) }),
            ...(hidden?.includes(prop.id) && { hiddenProperties: [...hidden, copy.id] }),
          },
        })
        .where(eq(databaseView.id, v.id));
    }
    return copy;
  });
}

/** Reorders a property in the database (page panel order, and views without an explicit order). */
export async function moveProperty(propertyId: string, target: { beforeId?: string | null; afterId?: string | null }) {
  const t = z.object({ beforeId: z.uuid().nullish(), afterId: z.uuid().nullish() }).parse(target);
  const prop = await requireProperty(z.uuid().parse(propertyId));
  const others = (
    await db
      .select({ id: databaseProperty.id, position: databaseProperty.position })
      .from(databaseProperty)
      .where(eq(databaseProperty.databaseId, prop.databaseId))
      .orderBy(asc(databaseProperty.position))
  ).filter((s) => s.id !== prop.id);
  let position: string;
  const anchor = t.beforeId ?? t.afterId;
  const i = anchor ? others.findIndex((s) => s.id === anchor) : -1;
  if (i === -1) position = positionAfter(others.at(-1)?.position);
  else if (t.beforeId) position = positionBetween(i > 0 ? others[i - 1].position : null, others[i].position);
  else position = positionBetween(others[i].position, others[i + 1]?.position ?? null);
  await db.update(databaseProperty).set({ position }).where(eq(databaseProperty.id, prop.id));
}

export async function deleteProperty(propertyId: string) {
  const prop = await requireProperty(propertyId);
  if (prop.type === "title") throw new Error("The title property cannot be deleted");
  assertNotManaged(prop, "be deleted");
  await db.delete(databaseProperty).where(eq(databaseProperty.id, propertyId));
}

// ---------- Vues ----------

const filterSchema = z.object({
  id: z.string(),
  propertyId: z.string(),
  operator: z.string(),
  value: z.union([z.string(), z.number(), z.null()]).optional(),
});
const viewConfigSchema = z.object({
  filters: z.array(filterSchema).optional(),
  sorts: z.array(z.object({ propertyId: z.string(), direction: z.enum(["asc", "desc"]) })).optional(),
  groupBy: z.string().nullable().optional(),
  hiddenProperties: z.array(z.string()).optional(),
  propertyOrder: z.array(z.string()).optional(),
  widths: z.record(z.string(), z.number()).optional(),
  datePropertyId: z.string().nullable().optional(),
  showCover: z.boolean().optional(),
});

export async function addView(databaseId: string, input: { name: string; type: (typeof VIEW_TYPES)[number] }) {
  const data = z.object({ name: z.string().min(1).max(100), type: z.enum(VIEW_TYPES) }).parse(input);
  await requireDatabase(databaseId, "edit");
  const views = await db
    .select()
    .from(databaseView)
    .where(eq(databaseView.databaseId, databaseId))
    .orderBy(asc(databaseView.position));
  const props = await db.select().from(databaseProperty).where(eq(databaseProperty.databaseId, databaseId));
  const config: ViewConfig = { filters: [], sorts: [] };
  if (data.type === "board") {
    let group = props.find((p) => p.type === "status" || p.type === "select");
    if (!group) {
      const statusPos = positionAfter(
        props
          .map((p) => p.position)
          .sort()
          .at(-1),
      );
      [group] = await db
        .insert(databaseProperty)
        .values({
          databaseId,
          name: "Status",
          type: "status",
          position: statusPos,
          config: {
            options: defaultStatusOptions(),
          },
        })
        .returning();
    }
    config.groupBy = group.id;
  }
  if (data.type === "calendar") {
    let date = props.find((p) => p.type === "date");
    if (!date) {
      [date] = await db
        .insert(databaseProperty)
        .values({
          databaseId,
          name: "Date",
          type: "date",
          config: {},
          position: positionAfter(
            props
              .map((p) => p.position)
              .sort()
              .at(-1),
          ),
        })
        .returning();
    }
    config.datePropertyId = date.id;
  }
  const [view] = await db
    .insert(databaseView)
    .values({ databaseId, name: data.name, type: data.type, config, position: positionAfter(views.at(-1)?.position) })
    .returning();
  return view;
}

export async function updateView(
  viewId: string,
  patch: { name?: string; type?: (typeof VIEW_TYPES)[number]; config?: ViewConfig },
) {
  const data = z
    .object({
      name: z.string().min(1).max(100).optional(),
      type: z.enum(VIEW_TYPES).optional(),
      config: viewConfigSchema.optional(),
    })
    .parse(patch);
  const view = await requireView(viewId);
  const [updated] = await db
    .update(databaseView)
    .set({
      ...(data.name && { name: data.name }),
      ...(data.type && { type: data.type }),
      ...(data.config && { config: { ...view.config, ...data.config } as ViewConfig }),
    })
    .where(eq(databaseView.id, viewId))
    .returning();
  return updated;
}

export async function deleteView(viewId: string) {
  const view = await requireView(viewId);
  const count = await db
    .select({ id: databaseView.id })
    .from(databaseView)
    .where(eq(databaseView.databaseId, view.databaseId));
  if (count.length <= 1) throw new Error("A database must keep at least one view");
  await db.delete(databaseView).where(eq(databaseView.id, viewId));
}

// ---------- Lignes ----------

const valueSchema: z.ZodType<PropertyValue> = z.union([
  z.string(),
  z.number(),
  z.boolean(),
  z.array(z.string()),
  z.object({ start: z.string(), end: z.string().nullish() }),
  z.null(),
]);

export async function createRow(
  databaseId: string,
  input: {
    title?: string;
    properties?: Record<string, PropertyValue>;
    afterId?: string | null;
    beforeId?: string | null;
  } = {},
) {
  const properties = z.record(z.string(), valueSchema).parse(input.properties ?? {});
  const { user, page: dbPage } = await requireDatabase(databaseId, "edit");
  const props = await db.select().from(databaseProperty).where(eq(databaseProperty.databaseId, databaseId));
  const siblings = await db
    .select({ id: page.id, position: page.position })
    .from(page)
    .where(and(eq(page.parentId, databaseId), eq(page.parentKind, "database")))
    .orderBy(asc(page.position));
  let position: string;
  if (input.beforeId) {
    const i = siblings.findIndex((s) => s.id === input.beforeId);
    position = positionBetween(i > 0 ? siblings[i - 1].position : null, siblings[i]?.position ?? null);
  } else if (input.afterId) {
    const i = siblings.findIndex((s) => s.id === input.afterId);
    position = positionBetween(siblings[i]?.position ?? null, siblings[i + 1]?.position ?? null);
  } else position = positionAfter(siblings.at(-1)?.position);
  const [row] = await db
    .insert(page)
    .values({
      workspaceId: dbPage.workspaceId,
      parentId: databaseId,
      parentKind: "database",
      kind: "page",
      title: input.title ?? "",
      properties: {
        ...sanitizeProperties(
          properties,
          props.filter((p) => !isReadOnly(p)),
        ),
        ...valuesForNew(databaseId, props),
      },
      position,
      createdBy: user.id,
      lastEditedBy: user.id,
    })
    .returning();
  return row;
}

export async function updateRowProperty(rowId: string, propertyId: string, value: PropertyValue) {
  const input = valueSchema.parse(value);
  const { user, page: row } = await requireRow(rowId);
  const [prop] = await db
    .select()
    .from(databaseProperty)
    .where(and(eq(databaseProperty.id, propertyId), eq(databaseProperty.databaseId, row.parentId!)));
  if (!prop) throw new ForbiddenError("Unknown property");
  if (isReadOnly(prop)) assertNotManaged(prop, "be edited directly");
  if (prop.type === "title") {
    await db
      .update(page)
      .set({ title: String(input ?? ""), lastEditedBy: user.id, updatedAt: new Date() })
      .where(eq(page.id, rowId));
    return;
  }
  if (prop.type === "created_time" || prop.type === "last_edited_time") return;
  const def: PropertyDef = { id: prop.id, name: prop.name, type: prop.type, config: prop.config };
  const v = coerceValue(input, def);
  await db
    .update(page)
    .set({ properties: patchProperties({ [propertyId]: v }), lastEditedBy: user.id, updatedAt: new Date() })
    .where(eq(page.id, rowId));
}

export async function moveRow(rowId: string, target: { beforeId?: string | null; afterId?: string | null }) {
  const { page: row } = await requireRow(rowId);
  const siblings = await db
    .select({ id: page.id, position: page.position })
    .from(page)
    .where(and(eq(page.parentId, row.parentId!), eq(page.parentKind, "database")))
    .orderBy(asc(page.position));
  const others = siblings.filter((s) => s.id !== rowId);
  let position: string;
  if (target.beforeId) {
    const i = others.findIndex((s) => s.id === target.beforeId);
    position = positionBetween(i > 0 ? others[i - 1].position : null, others[i]?.position ?? null);
  } else if (target.afterId) {
    const i = others.findIndex((s) => s.id === target.afterId);
    position = positionBetween(others[i]?.position ?? null, others[i + 1]?.position ?? null);
  } else position = positionAfter(others.at(-1)?.position);
  await db.update(page).set({ position }).where(eq(page.id, rowId));
}

export async function archiveRows(rowIds: string[]) {
  const ids = z.array(z.uuid()).max(500).parse(rowIds);
  for (const id of ids) await requireRow(id);
  if (!ids.length) return;
  return reportRefusal(() =>
    db.transaction(async (tx) => {
      await checkArchive(tx, ids);
      await tx.update(page).set({ archivedAt: new Date() }).where(inArray(page.id, ids));
    }),
  );
}
