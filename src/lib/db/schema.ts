import { sql } from "drizzle-orm";
import { customType, index, jsonb, pgTable, primaryKey, text, timestamp, uuid } from "drizzle-orm/pg-core";
import { user } from "./auth-schema";
import type { PropertyConfig, PropertyType, PropertyValue, ViewConfig, ViewType } from "../database-engine/types";

export * from "./auth-schema";

const bytea = customType<{ data: Uint8Array; driverData: Buffer }>({
  dataType: () => "bytea",
  toDriver: (v) => Buffer.from(v),
  fromDriver: (v) => new Uint8Array(v),
});

export type WorkspaceRole = "owner" | "editor" | "viewer";
export type ParentKind = "workspace" | "page" | "database";
export type PageKind = "page" | "database";

export const workspace = pgTable("workspace", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  icon: text("icon"),
  /** Marketplace features, by key: true when enabled. */
  features: jsonb("features").$type<Record<string, boolean>>().notNull().default({}),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const workspaceMember = pgTable(
  "workspace_member",
  {
    workspaceId: uuid("workspace_id")
      .notNull()
      .references(() => workspace.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    role: text("role").$type<WorkspaceRole>().notNull().default("editor"),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.workspaceId, t.userId] })],
);

export const workspaceInvite = pgTable("workspace_invite", {
  id: uuid("id").primaryKey().defaultRandom(),
  workspaceId: uuid("workspace_id")
    .notNull()
    .references(() => workspace.id, { onDelete: "cascade" }),
  email: text("email").notNull(),
  role: text("role").$type<WorkspaceRole>().notNull().default("editor"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const page = pgTable(
  "page",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    workspaceId: uuid("workspace_id")
      .notNull()
      .references(() => workspace.id, { onDelete: "cascade" }),
    parentId: uuid("parent_id"),
    parentKind: text("parent_kind").$type<ParentKind>().notNull().default("workspace"),
    kind: text("kind").$type<PageKind>().notNull().default("page"),
    title: text("title").notNull().default(""),
    icon: text("icon"),
    coverUrl: text("cover_url"),
    position: text("position").notNull(),
    /** Property values when the page is a database row. */
    properties: jsonb("properties").$type<Record<string, PropertyValue>>().notNull().default({}),
    fullWidth: text("full_width").$type<"0" | "1">().notNull().default("0"),
    archivedAt: timestamp("archived_at"),
    createdBy: text("created_by").references(() => user.id, { onDelete: "set null" }),
    lastEditedBy: text("last_edited_by").references(() => user.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at").notNull().defaultNow(),
    updatedAt: timestamp("updated_at").notNull().defaultNow(),
  },
  (t) => [
    index("page_workspace_parent_idx").on(t.workspaceId, t.parentId),
    index("page_search_idx").using("gin", sql`to_tsvector('simple', ${t.title})`),
  ],
);

export const pageDoc = pgTable("page_doc", {
  pageId: uuid("page_id")
    .primaryKey()
    .references(() => page.id, { onDelete: "cascade" }),
  state: bytea("state").notNull(),
  plaintext: text("plaintext").notNull().default(""),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const favorite = pgTable(
  "favorite",
  {
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    pageId: uuid("page_id")
      .notNull()
      .references(() => page.id, { onDelete: "cascade" }),
    position: text("position").notNull(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.pageId] })],
);

export const databaseProperty = pgTable("database_property", {
  id: uuid("id").primaryKey().defaultRandom(),
  databaseId: uuid("database_id")
    .notNull()
    .references(() => page.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  type: text("type").$type<PropertyType>().notNull(),
  config: jsonb("config").$type<PropertyConfig>().notNull().default({}),
  position: text("position").notNull(),
});

export const databaseView = pgTable("database_view", {
  id: uuid("id").primaryKey().defaultRandom(),
  databaseId: uuid("database_id")
    .notNull()
    .references(() => page.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  type: text("type").$type<ViewType>().notNull().default("table"),
  config: jsonb("config").$type<ViewConfig>().notNull().default({}),
  position: text("position").notNull(),
});

export type Page = typeof page.$inferSelect;
export type DatabaseProperty = typeof databaseProperty.$inferSelect;
export type DatabaseView = typeof databaseView.$inferSelect;
export type Workspace = typeof workspace.$inferSelect;
