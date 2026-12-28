import type { DateValue, PropertyDef, PropertyValue, Row } from "./types";

/** Raw property value for a row (handles computed properties). */
export function getRowValue(row: Row, prop: PropertyDef): PropertyValue {
  switch (prop.type) {
    case "title":
      return row.title;
    case "created_time":
      return toIso(row.createdAt);
    case "last_edited_time":
      return toIso(row.updatedAt);
    default:
      return row.properties[prop.id] ?? null;
  }
}

function toIso(d: string | Date): string {
  return typeof d === "string" ? d : d.toISOString();
}

export function isDateValue(v: unknown): v is DateValue {
  return typeof v === "object" && v !== null && !Array.isArray(v) && "start" in v;
}

export function isEmptyValue(v: PropertyValue): boolean {
  if (v === null || v === undefined) return true;
  if (typeof v === "string") return v.trim() === "";
  if (Array.isArray(v)) return v.length === 0;
  if (typeof v === "boolean") return v === false;
  if (isDateValue(v)) return !v.start;
  return false;
}

/** Text representation for search, text filters, and export. */
export function valueToText(v: PropertyValue, prop: PropertyDef): string {
  if (v === null || v === undefined) return "";
  if (prop.type === "select" || prop.type === "status") {
    return prop.config.options?.find((o) => o.id === v)?.name ?? "";
  }
  if (prop.type === "multi_select" && Array.isArray(v)) {
    return v
      .map((id) => prop.config.options?.find((o) => o.id === id)?.name)
      .filter(Boolean)
      .join(", ");
  }
  if (isDateValue(v)) return v.end ? `${v.start} → ${v.end}` : v.start;
  if (Array.isArray(v)) return v.join(", ");
  return String(v);
}

/** Normalizes a value when a property type changes. */
export function coerceValue(v: PropertyValue, to: PropertyDef): PropertyValue {
  if (v === null || v === undefined) return null;
  switch (to.type) {
    case "number": {
      const n = typeof v === "number" ? v : Number(String(v).replace(",", "."));
      return Number.isFinite(n) ? n : null;
    }
    case "checkbox":
      return typeof v === "boolean" ? v : ["true", "1", "yes", "oui"].includes(String(v).toLowerCase());
    case "text":
    case "url":
    case "email":
      return typeof v === "string" ? v : isDateValue(v) ? v.start : Array.isArray(v) ? v.join(", ") : String(v);
    case "select":
    case "status": {
      const id = Array.isArray(v) ? v[0] : typeof v === "string" ? v : null;
      return id && to.config.options?.some((o) => o.id === id) ? id : null;
    }
    case "multi_select": {
      const ids = Array.isArray(v) ? v : typeof v === "string" ? [v] : [];
      return ids.filter((id) => to.config.options?.some((o) => o.id === id));
    }
    case "date":
      if (isDateValue(v)) return v;
      return typeof v === "string" && /^\d{4}-\d{2}-\d{2}/.test(v) ? { start: v.slice(0, 10) } : null;
    case "person":
      return Array.isArray(v) ? v : null;
    case "relation":
      if (!Array.isArray(v)) return null;
      return to.config.relationLimit ? v.slice(0, to.config.relationLimit) : v;
    default:
      return v;
  }
}
