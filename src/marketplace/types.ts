import type { ReactNode } from "react";
import type { DatabaseData } from "@/hooks/use-database";
import type { DB, Tx } from "@/lib/db";
import type { DynamicFilterValues, PropertyDef, PropertyValue, Row } from "@/lib/database-engine";

/** What the marketplace shows. Serializable: it is sent to the client as is. */
export interface FeatureManifest {
  /** Folder name under `src/marketplace/`, also the prefix of the feature's `systemKey`s. */
  key: string;
  name: string;
  description: string;
  /** Emoji. */
  icon: string;
  /** What gets added to the workspace, in a few words each. */
  includes: string[];
}

/** Editable cell that a feature provides for one of its read-only properties. */
export interface FeatureCellProps {
  prop: PropertyDef;
  row: Row;
  data: DatabaseData;
  /** Style of the cell, and current value: to put on the element that opens the editor. */
  className: string;
  children: ReactNode;
}

/** A database with properties managed by the feature, indexed by `systemKey`. */
export interface ManagedDatabase {
  id: string;
  properties: Record<string, PropertyDef>;
}

export interface ManagedRow {
  id: string;
  properties: Record<string, PropertyValue>;
}

/**
 * A feature adds no table and no column: it is made of databases whose properties carry a
 * `systemKey` (`<feature key>.<name>`), and of the rules below. The rules apply to these databases
 * even while the feature is disabled, so that its data stays consistent until it is enabled again.
 */
export interface Feature {
  manifest: FeatureManifest;
  /** Creates the databases, in the given transaction. Returns the page to open. */
  install(tx: Tx, ctx: { workspaceId: string; userId: string }): Promise<string>;
  /** `systemKey`s of the properties that only the feature's own actions may write. */
  readOnlyKeys?: string[];
  /** Throws a `RefusalError` to refuse that rows go to the trash (or are deleted). */
  beforeArchive?(tx: Tx, database: ManagedDatabase, rows: ManagedRow[]): Promise<void>;
  /** Throws a `RefusalError` to refuse that a row leaves its database. */
  beforeMove?(tx: Tx, database: ManagedDatabase, row: ManagedRow): Promise<void>;
  /** Repairs rows that have just come back from the trash, alone or along with their database. */
  onRestore?(tx: Tx, database: ManagedDatabase, rows: ManagedRow[]): Promise<void>;
  /** Values, by property id, set on every new row, and on a page moved into the database. */
  onCreate?(database: ManagedDatabase): Record<string, PropertyValue>;
  /** Values, by property id, that replace the original ones in the copy of a row. */
  onDuplicate?(database: ManagedDatabase, row: ManagedRow): Record<string, PropertyValue>;
  /** `$name` values offered by the relation filters of the database. */
  filterValues?(db: DB, database: ManagedDatabase): Promise<DynamicFilterValues>;
}
