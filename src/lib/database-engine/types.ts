export const PROPERTY_TYPES = [
  "title",
  "text",
  "number",
  "select",
  "multi_select",
  "status",
  "date",
  "checkbox",
  "url",
  "email",
  "person",
  "relation",
  "created_time",
  "last_edited_time",
] as const;
export type PropertyType = (typeof PROPERTY_TYPES)[number];

export const OPTION_COLORS = [
  "default",
  "gray",
  "brown",
  "orange",
  "yellow",
  "green",
  "blue",
  "purple",
  "pink",
  "red",
] as const;
export type OptionColor = (typeof OPTION_COLORS)[number];

export interface SelectOption {
  id: string;
  name: string;
  color: OptionColor;
  /** Status options only: rows with this status count as finished. */
  done?: boolean;
}

export interface PropertyConfig {
  options?: SelectOption[];
  numberFormat?: "number" | "percent" | "euro" | "dollar";
  relationDatabaseId?: string;
  /** Set by the server only: a relation limited to one linked row. */
  relationLimit?: 1;
  /** Set by the server only: identifies a property managed by a feature, even once renamed. */
  systemKey?: string;
}

export interface DateValue {
  start: string; // ISO yyyy-mm-dd
  end?: string | null;
}

export type PropertyValue = string | number | boolean | string[] | DateValue | null;

export interface PropertyDef {
  id: string;
  name: string;
  type: PropertyType;
  config: PropertyConfig;
  /** Computed by the server: only a feature's own actions may write the values. */
  readOnly?: boolean;
}

/** Database row as seen by the engine. */
export interface Row {
  id: string;
  title: string;
  icon?: string | null;
  coverUrl?: string | null;
  properties: Record<string, PropertyValue>;
  createdAt: string | Date;
  updatedAt: string | Date;
  createdBy?: string | null;
  lastEditedBy?: string | null;
  position: string;
}

export type FilterOperator =
  | "contains"
  | "not_contains"
  | "equals"
  | "not_equals"
  | "starts_with"
  | "ends_with"
  | "gt"
  | "lt"
  | "gte"
  | "lte"
  | "before"
  | "after"
  | "is_checked"
  | "is_not_checked"
  | "is_empty"
  | "is_not_empty";

export interface Filter {
  id: string;
  propertyId: string;
  operator: FilterOperator;
  value?: string | number | null;
}

/** Relation filter value computed by the server, referenced in a filter as `$name`. Null when nothing matches. */
export interface DynamicFilterValue {
  label: string;
  value: string | null;
}
export type DynamicFilterValues = Record<string, DynamicFilterValue>;

export interface Sort {
  propertyId: string;
  direction: "asc" | "desc";
}

export const VIEW_TYPES = ["table", "board", "list", "gallery", "calendar"] as const;
export type ViewType = (typeof VIEW_TYPES)[number];

export interface ViewConfig {
  filters?: Filter[];
  sorts?: Sort[];
  groupBy?: string | null;
  hiddenProperties?: string[];
  propertyOrder?: string[];
  widths?: Record<string, number>;
  datePropertyId?: string | null;
  showCover?: boolean;
}
