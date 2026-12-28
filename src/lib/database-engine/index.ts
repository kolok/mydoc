export * from "./types";
export * from "./values";
export * from "./filter";
export * from "./sort";
export * from "./group";
export * from "./properties";

import type { DynamicFilterValues, PropertyDef, Row, ViewConfig } from "./types";
import { filterRows } from "./filter";
import { sortRows } from "./sort";

/** Full view pipeline: filters → search → sorts. */
export function applyView(
  rows: Row[],
  props: PropertyDef[],
  config: ViewConfig,
  search?: string,
  dynamic?: DynamicFilterValues,
): Row[] {
  return sortRows(filterRows(rows, config.filters ?? [], props, search, dynamic), config.sorts ?? [], props);
}

/** Visible properties for a view in order (title is always first). */
export function visibleProperties(props: PropertyDef[], config: ViewConfig): PropertyDef[] {
  const order = config.propertyOrder ?? [];
  const hidden = new Set(config.hiddenProperties ?? []);
  const rank = (p: PropertyDef, i: number) => {
    if (p.type === "title") return -1;
    const o = order.indexOf(p.id);
    return o === -1 ? order.length + i : o;
  };
  const sorted = props
    .map((p, i) => ({ p, r: rank(p, i) }))
    .sort((a, b) => a.r - b.r)
    .map((x) => x.p);
  return sorted.filter((p) => p.type === "title" || !hidden.has(p.id));
}
