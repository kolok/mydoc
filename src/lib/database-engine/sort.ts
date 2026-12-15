import type { PropertyDef, PropertyValue, Row, Sort } from "./types";
import { getRowValue, isDateValue, isEmptyValue, valueToText } from "./values";

function rank(v: PropertyValue, prop: PropertyDef): number | string {
  if (prop.type === "number" && typeof v === "number") return v;
  if (prop.type === "checkbox") return v === true ? 1 : 0;
  if ((prop.type === "select" || prop.type === "status") && typeof v === "string") {
    const idx = prop.config.options?.findIndex((o) => o.id === v) ?? -1;
    return idx;
  }
  if (isDateValue(v)) return v.start;
  return valueToText(v, prop).toLowerCase();
}

function compare(a: number | string, b: number | string): number {
  if (typeof a === "number" && typeof b === "number") return a - b;
  return String(a).localeCompare(String(b), "fr", { numeric: true });
}

/** Tri multi-critères ; les valeurs vides vont toujours à la fin ; à défaut, ordre manuel (position). */
export function sortRows(rows: Row[], sorts: Sort[], props: PropertyDef[]): Row[] {
  const byId = new Map(props.map((p) => [p.id, p]));
  const active = sorts.filter((s) => byId.has(s.propertyId));
  return [...rows].sort((ra, rb) => {
    for (const s of active) {
      const prop = byId.get(s.propertyId)!;
      const va = getRowValue(ra, prop);
      const vb = getRowValue(rb, prop);
      const ea = prop.type !== "checkbox" && isEmptyValue(va);
      const eb = prop.type !== "checkbox" && isEmptyValue(vb);
      if (ea !== eb) return ea ? 1 : -1;
      if (ea && eb) continue;
      const c = compare(rank(va, prop), rank(vb, prop));
      if (c !== 0) return s.direction === "asc" ? c : -c;
    }
    return ra.position < rb.position ? -1 : ra.position > rb.position ? 1 : 0;
  });
}
