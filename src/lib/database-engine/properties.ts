import type { PropertyConfig, PropertyDef, PropertyValue, SelectOption } from "./types";
import { coerceValue } from "./values";

/** Options of a new status property. */
export function defaultStatusOptions(): SelectOption[] {
  return [
    { id: "todo", name: "To do", color: "gray" },
    { id: "doing", name: "In progress", color: "blue" },
    { id: "done", name: "Done", color: "green", done: true },
  ];
}

/**
 * Config sent by a client, with the server-managed fields taken from the stored one.
 * The target of a feature-managed relation cannot change either.
 */
export function mergeConfig(stored: PropertyConfig, incoming: PropertyConfig): PropertyConfig {
  const config = { ...incoming };
  delete config.relationLimit;
  delete config.systemKey;
  if (stored.relationLimit) config.relationLimit = stored.relationLimit;
  if (stored.systemKey) {
    config.systemKey = stored.systemKey;
    config.relationDatabaseId = stored.relationDatabaseId;
  }
  return config;
}

/** Keeps the known, writable properties of a new row and normalizes their values. */
export function sanitizeProperties(
  input: Record<string, PropertyValue>,
  props: PropertyDef[],
): Record<string, PropertyValue> {
  const out: Record<string, PropertyValue> = {};
  for (const p of props) {
    if (["title", "created_time", "last_edited_time"].includes(p.type) || !Object.hasOwn(input, p.id)) continue;
    out[p.id] = coerceValue(input[p.id], p);
  }
  return out;
}

/** Name for a duplicated property: "Name (copy)", then "Name (copy 2)", … avoiding existing names. */
export function copyPropertyName(name: string, existing: string[]): string {
  const taken = new Set(existing);
  let candidate = `${name} (copy)`;
  for (let i = 2; taken.has(candidate); i++) candidate = `${name} (copy ${i})`;
  return candidate;
}

/** Toggles `id` in a hidden-properties list. */
export function toggleHidden(hidden: string[] | undefined, id: string): string[] {
  const list = hidden ?? [];
  return list.includes(id) ? list.filter((x) => x !== id) : [...list, id];
}

/** Inserts `id` right after `afterId` in an order list (appends when `afterId` is absent). */
export function insertAfter(order: string[], afterId: string, id: string): string[] {
  const rest = order.filter((x) => x !== id);
  const i = rest.indexOf(afterId);
  if (i === -1) return [...rest, id];
  return [...rest.slice(0, i + 1), id, ...rest.slice(i + 1)];
}

/**
 * Drop target for a sortable list: dragging `activeId` onto `overId` places it
 * before `overId` when moving up, after it when moving down. Null when nothing moves.
 */
export function dropTarget(
  ids: string[],
  activeId: string,
  overId: string,
): { beforeId: string } | { afterId: string } | null {
  const from = ids.indexOf(activeId);
  const to = ids.indexOf(overId);
  if (from === -1 || to === -1 || from === to) return null;
  return from < to ? { afterId: overId } : { beforeId: overId };
}

/** Moves `activeId` next to the target in `items` (same semantics as `dropTarget`). */
export function applyDrop<T extends { id: string }>(
  items: T[],
  activeId: string,
  target: { beforeId?: string | null; afterId?: string | null },
): T[] {
  const moving = items.find((x) => x.id === activeId);
  if (!moving) return items;
  const rest = items.filter((x) => x.id !== activeId);
  const anchor = target.beforeId ?? target.afterId;
  const i = anchor ? rest.findIndex((x) => x.id === anchor) : -1;
  if (i === -1) return [...rest, moving];
  const at = target.beforeId ? i : i + 1;
  return [...rest.slice(0, at), moving, ...rest.slice(at)];
}
