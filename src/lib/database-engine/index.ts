export * from "./types";
export * from "./values";
export * from "./filter";
export * from "./sort";
export * from "./group";

import type { PropertyDef, Row, ViewConfig } from "./types";
import { filterRows } from "./filter";
import { sortRows } from "./sort";

/** Pipeline complet d'une vue : filtres → recherche → tris. */
export function applyView(rows: Row[], props: PropertyDef[], config: ViewConfig, search?: string): Row[] {
  return sortRows(filterRows(rows, config.filters ?? [], props, search), config.sorts ?? [], props);
}

/** Propriétés visibles d'une vue dans l'ordre (le titre est toujours premier). */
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
