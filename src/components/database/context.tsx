"use client";
import { createContext, useContext } from "react";
import type { PropertyDef, PropertyValue, ViewConfig, ViewType } from "@/lib/database-engine";
import type { DatabaseData } from "@/hooks/use-database";
import type { useDatabaseMutations } from "@/hooks/use-database";

export type DbView = { id: string; name: string; type: ViewType; config: ViewConfig; position: string };

export interface DatabaseCtx {
  databaseId: string;
  workspaceId: string;
  data: DatabaseData;
  view: DbView;
  mutations: ReturnType<typeof useDatabaseMutations>;
  canEdit: boolean;
  visibleProps: PropertyDef[];
  titleProp: PropertyDef;
  openRow: (rowId: string) => void;
  /** Creates a row that matches the filters of the current view. */
  addRow: (properties?: Record<string, PropertyValue>, onCreated?: (rowId: string) => void) => void;
  updateConfig: (config: Partial<ViewConfig>) => void;
}

export const DatabaseContext = createContext<DatabaseCtx | null>(null);

export function useDb() {
  const ctx = useContext(DatabaseContext);
  if (!ctx) throw new Error("useDb outside a database context");
  return ctx;
}
