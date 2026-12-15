import type { Filter, FilterOperator, PropertyDef, PropertyType, Row } from "./types";
import { getRowValue, isDateValue, isEmptyValue, valueToText } from "./values";

export const OPERATORS_BY_TYPE: Record<PropertyType, FilterOperator[]> = {
  title: ["contains", "not_contains", "equals", "not_equals", "starts_with", "ends_with", "is_empty", "is_not_empty"],
  text: ["contains", "not_contains", "equals", "not_equals", "starts_with", "ends_with", "is_empty", "is_not_empty"],
  url: ["contains", "not_contains", "equals", "is_empty", "is_not_empty"],
  email: ["contains", "not_contains", "equals", "is_empty", "is_not_empty"],
  number: ["equals", "not_equals", "gt", "lt", "gte", "lte", "is_empty", "is_not_empty"],
  select: ["equals", "not_equals", "is_empty", "is_not_empty"],
  status: ["equals", "not_equals", "is_empty", "is_not_empty"],
  multi_select: ["contains", "not_contains", "is_empty", "is_not_empty"],
  date: ["equals", "before", "after", "is_empty", "is_not_empty"],
  created_time: ["equals", "before", "after"],
  last_edited_time: ["equals", "before", "after"],
  checkbox: ["is_checked", "is_not_checked"],
  person: ["contains", "not_contains", "is_empty", "is_not_empty"],
  relation: ["contains", "not_contains", "is_empty", "is_not_empty"],
};

export const OPERATOR_LABELS: Record<FilterOperator, string> = {
  contains: "contient",
  not_contains: "ne contient pas",
  equals: "est",
  not_equals: "n'est pas",
  starts_with: "commence par",
  ends_with: "finit par",
  gt: ">",
  lt: "<",
  gte: "≥",
  lte: "≤",
  before: "avant",
  after: "après",
  is_checked: "est coché",
  is_not_checked: "n'est pas coché",
  is_empty: "est vide",
  is_not_empty: "n'est pas vide",
};

export function operatorNeedsValue(op: FilterOperator): boolean {
  return !["is_empty", "is_not_empty", "is_checked", "is_not_checked"].includes(op);
}

function dateOf(v: unknown): string | null {
  if (isDateValue(v)) return v.start.slice(0, 10);
  if (typeof v === "string" && v) return v.slice(0, 10);
  return null;
}

export function matchesFilter(row: Row, filter: Filter, prop: PropertyDef): boolean {
  const raw = getRowValue(row, prop);
  const op = filter.operator;
  if (op === "is_empty") return isEmptyValue(raw);
  if (op === "is_not_empty") return !isEmptyValue(raw);
  if (op === "is_checked") return raw === true;
  if (op === "is_not_checked") return raw !== true;

  const fv = filter.value;
  // Un filtre sans valeur ne restreint rien (comme Notion pendant la saisie).
  if (fv === undefined || fv === null || fv === "") return true;

  switch (prop.type) {
    case "number": {
      if (typeof raw !== "number") return op === "not_equals";
      const n = Number(fv);
      return op === "equals"
        ? raw === n
        : op === "not_equals"
          ? raw !== n
          : op === "gt"
            ? raw > n
            : op === "lt"
              ? raw < n
              : op === "gte"
                ? raw >= n
                : op === "lte"
                  ? raw <= n
                  : true;
    }
    case "select":
    case "status":
      return op === "equals" ? raw === fv : op === "not_equals" ? raw !== fv : true;
    case "multi_select":
    case "person":
    case "relation": {
      const arr = Array.isArray(raw) ? raw : [];
      return op === "contains" ? arr.includes(String(fv)) : op === "not_contains" ? !arr.includes(String(fv)) : true;
    }
    case "date":
    case "created_time":
    case "last_edited_time": {
      const d = dateOf(raw);
      const target = String(fv).slice(0, 10);
      if (!d) return false;
      return op === "equals" ? d === target : op === "before" ? d < target : op === "after" ? d > target : true;
    }
    default: {
      const text = valueToText(raw, prop).toLowerCase();
      const q = String(fv).toLowerCase();
      return op === "contains"
        ? text.includes(q)
        : op === "not_contains"
          ? !text.includes(q)
          : op === "equals"
            ? text === q
            : op === "not_equals"
              ? text !== q
              : op === "starts_with"
                ? text.startsWith(q)
                : op === "ends_with"
                  ? text.endsWith(q)
                  : true;
    }
  }
}

/** Applique tous les filtres (ET logique) + une recherche plein texte optionnelle. */
export function filterRows(rows: Row[], filters: Filter[], props: PropertyDef[], search?: string): Row[] {
  const byId = new Map(props.map((p) => [p.id, p]));
  const q = search?.trim().toLowerCase();
  return rows.filter((row) => {
    for (const f of filters) {
      const prop = byId.get(f.propertyId);
      if (prop && !matchesFilter(row, f, prop)) return false;
    }
    if (q) {
      const haystack = [row.title, ...props.map((p) => valueToText(getRowValue(row, p), p))].join(" ").toLowerCase();
      if (!haystack.includes(q)) return false;
    }
    return true;
  });
}
