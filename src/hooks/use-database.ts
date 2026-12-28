"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  applyDrop,
  type PropertyConfig,
  type PropertyType,
  type PropertyValue,
  type ViewConfig,
  type ViewType,
} from "@/lib/database-engine";
import {
  addProperty,
  addView,
  archiveRows,
  createRow,
  deleteProperty,
  deleteView,
  duplicateProperty,
  getDatabase,
  moveProperty,
  moveRow,
  updateProperty,
  updateRowProperty,
  updateView,
  type DatabaseData,
} from "@/server/actions/databases";
import { orRefused } from "@/lib/refusal";
import { qk } from "./queries";

export type { DatabaseData };

export function useDatabaseQuery(databaseId: string) {
  return useQuery({
    queryKey: qk.database(databaseId),
    queryFn: () => getDatabase(databaseId),
    enabled: Boolean(databaseId),
    // The rules of a feature can change many rows at once: refresh what others may have changed.
    refetchOnWindowFocus: (query) => Boolean(query.state.data?.feature),
  });
}

/** Database mutations with optimistic cache updates. */
export function useDatabaseMutations(databaseId: string) {
  const qc = useQueryClient();
  const key = qk.database(databaseId);
  const set = (fn: (d: DatabaseData) => DatabaseData) => qc.setQueryData<DatabaseData>(key, (d) => (d ? fn(d) : d));
  const refresh = () => qc.invalidateQueries({ queryKey: key });
  const onError = (e: unknown) => {
    toast.error(e instanceof Error ? e.message : "An error occurred");
    refresh();
  };

  const setCell = useMutation({
    mutationFn: (v: { rowId: string; propertyId: string; value: PropertyValue }) =>
      updateRowProperty(v.rowId, v.propertyId, v.value),
    onMutate: ({ rowId, propertyId, value }) =>
      set((d) => {
        const prop = d.properties.find((p) => p.id === propertyId);
        return {
          ...d,
          rows: d.rows.map((r) =>
            r.id !== rowId
              ? r
              : prop?.type === "title"
                ? { ...r, title: String(value ?? "") }
                : { ...r, properties: { ...r.properties, [propertyId]: value } },
          ),
        };
      }),
    onSuccess: (_r, { rowId, propertyId }) => {
      const prop = qc.getQueryData<DatabaseData>(key)?.properties.find((p) => p.id === propertyId);
      qc.invalidateQueries({ queryKey: qk.page(rowId) });
      if (prop?.type === "title") qc.invalidateQueries({ queryKey: ["sidebar"] });
    },
    onError,
  });

  const addRow = useMutation({
    mutationFn: (v: { properties?: Record<string, PropertyValue>; title?: string; afterId?: string | null }) =>
      createRow(databaseId, v),
    onSuccess: (row) => {
      set((d) => ({
        ...d,
        rows: [
          ...d.rows,
          {
            id: row.id,
            title: row.title,
            icon: row.icon,
            coverUrl: row.coverUrl,
            properties: row.properties,
            createdAt: new Date(row.createdAt).toISOString(),
            updatedAt: new Date(row.updatedAt).toISOString(),
            createdBy: row.createdBy,
            lastEditedBy: row.lastEditedBy,
            position: row.position,
          },
        ],
      }));
      refresh();
    },
    onError,
  });

  const deleteRows = useMutation({
    mutationFn: (ids: string[]) => orRefused(archiveRows(ids)),
    onMutate: (ids) => set((d) => ({ ...d, rows: d.rows.filter((r) => !ids.includes(r.id)) })),
    onSuccess: (_r, ids) => toast(`${ids.length > 1 ? `${ids.length} rows moved` : "Row moved"} to trash`),
    onSettled: () => qc.invalidateQueries({ queryKey: ["trash"] }),
    onError,
  });

  const reorderRow = useMutation({
    mutationFn: (v: { rowId: string; beforeId?: string | null; afterId?: string | null }) =>
      moveRow(v.rowId, { beforeId: v.beforeId, afterId: v.afterId }),
    onSettled: refresh,
    onError,
  });

  const createProperty = useMutation({
    mutationFn: (v: { name: string; type: PropertyType }) => addProperty(databaseId, v),
    onSuccess: refresh,
    onError,
  });

  const editProperty = useMutation({
    mutationFn: (v: { id: string; name?: string; type?: PropertyType; config?: PropertyConfig }) =>
      updateProperty(v.id, { name: v.name, type: v.type, config: v.config }),
    onMutate: (v) =>
      set((d) => ({
        ...d,
        properties: d.properties.map((p) =>
          p.id === v.id
            ? {
                ...p,
                ...(v.name && { name: v.name }),
                ...(v.type && { type: v.type }),
                ...(v.config && { config: v.config }),
              }
            : p,
        ),
      })),
    onSuccess: (_r, v) => {
      if (v.type) refresh();
    },
    onError,
  });

  const removeProperty = useMutation({
    mutationFn: deleteProperty,
    onMutate: (id) => set((d) => ({ ...d, properties: d.properties.filter((p) => p.id !== id) })),
    onSettled: refresh,
    onError,
  });

  const copyProperty = useMutation({
    mutationFn: duplicateProperty,
    onSettled: refresh,
    onError,
  });

  const reorderProperty = useMutation({
    mutationFn: (v: { id: string; beforeId?: string | null; afterId?: string | null }) =>
      moveProperty(v.id, { beforeId: v.beforeId, afterId: v.afterId }),
    onMutate: (v) => set((d) => ({ ...d, properties: applyDrop(d.properties, v.id, v) })),
    onSettled: refresh,
    onError,
  });

  const createView = useMutation({
    mutationFn: (v: { name: string; type: ViewType }) => addView(databaseId, v),
    onSettled: refresh,
    onError,
  });

  const editView = useMutation({
    mutationFn: (v: { id: string; name?: string; type?: ViewType; config?: ViewConfig }) =>
      updateView(v.id, { name: v.name, type: v.type, config: v.config }),
    onMutate: (v) =>
      set((d) => ({
        ...d,
        views: d.views.map((view) =>
          view.id === v.id
            ? {
                ...view,
                ...(v.name && { name: v.name }),
                ...(v.type && { type: v.type }),
                ...(v.config && { config: { ...view.config, ...v.config } }),
              }
            : view,
        ),
      })),
    onError,
  });

  const removeView = useMutation({
    mutationFn: deleteView,
    onMutate: (id) => set((d) => ({ ...d, views: d.views.filter((v) => v.id !== id) })),
    onSettled: refresh,
    onError,
  });

  return {
    setCell,
    addRow,
    deleteRows,
    reorderRow,
    createProperty,
    editProperty,
    removeProperty,
    copyProperty,
    reorderProperty,
    createView,
    editView,
    removeView,
  };
}
