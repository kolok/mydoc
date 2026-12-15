import type { OptionColor, PropertyDef, Row } from "./types";
import { getRowValue } from "./values";

export const NO_VALUE = "__none__";

export interface Group {
  key: string;
  label: string;
  color: OptionColor;
  rows: Row[];
}

export function canGroupBy(prop: PropertyDef): boolean {
  return ["select", "status", "multi_select", "checkbox"].includes(prop.type);
}

/** Regroupe les lignes (vue tableau groupé / board). Les groupes suivent l'ordre des options. */
export function groupRows(rows: Row[], prop: PropertyDef): Group[] {
  if (prop.type === "checkbox") {
    return [
      { key: "true", label: "Coché", color: "green", rows: rows.filter((r) => getRowValue(r, prop) === true) },
      { key: "false", label: "Non coché", color: "default", rows: rows.filter((r) => getRowValue(r, prop) !== true) },
    ];
  }
  const options = prop.config.options ?? [];
  const groups: Group[] = [
    { key: NO_VALUE, label: `Sans ${prop.name}`, color: "default", rows: [] },
    ...options.map((o) => ({ key: o.id, label: o.name, color: o.color, rows: [] as Row[] })),
  ];
  const byKey = new Map(groups.map((g) => [g.key, g]));
  for (const row of rows) {
    const v = getRowValue(row, prop);
    const keys = Array.isArray(v) ? v : typeof v === "string" && v ? [v] : [];
    const valid = keys.filter((k) => byKey.has(k));
    if (valid.length === 0) byKey.get(NO_VALUE)!.rows.push(row);
    else for (const k of valid) byKey.get(k)!.rows.push(row);
  }
  return groups;
}

/** Nouvelle valeur d'une ligne déplacée dans un autre groupe (board drag & drop). */
export function valueForGroup(prop: PropertyDef, key: string): string | string[] | boolean | null {
  if (prop.type === "checkbox") return key === "true";
  if (key === NO_VALUE) return prop.type === "multi_select" ? [] : null;
  return prop.type === "multi_select" ? [key] : key;
}
