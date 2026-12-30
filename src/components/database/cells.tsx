"use client";
import { format, parseISO } from "date-fns";
import { enUS } from "date-fns/locale";
import { Check, Maximize2 } from "lucide-react";
import { useState } from "react";
import { OptionPill } from "@/components/common/option-pill";
import { PageIcon, pageTitle } from "@/components/common/page-icon";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useDatabaseQuery, type DatabaseData } from "@/hooks/use-database";
import {
  getRowValue,
  isDateValue,
  type DynamicFilterValues,
  type PropertyDef,
  type PropertyValue,
  type Row,
  type SelectOption,
} from "@/lib/database-engine";
import { cn } from "@/lib/utils";
import { featureUI } from "@/marketplace/registry.client";
import { OptionPicker } from "./option-picker";

const POPOVER_TYPES = new Set(["select", "multi_select", "status", "date", "person", "relation"]);
const INPUT_TYPES = new Set(["title", "text", "number", "url", "email"]);
const READONLY_TYPES = new Set(["created_time", "last_edited_time"]);

export function formatNumber(v: number, fmt?: string) {
  if (fmt === "percent") return `${v} %`;
  if (fmt === "euro") return new Intl.NumberFormat("en-US", { style: "currency", currency: "EUR" }).format(v);
  if (fmt === "dollar") return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(v);
  return new Intl.NumberFormat("en-US").format(v);
}

function fmtDate(iso: string, withTime = false) {
  try {
    return format(parseISO(iso), withTime ? "d MMM yyyy HH:mm" : "d MMM yyyy", { locale: enUS });
  } catch {
    return iso;
  }
}

/** Read-only display of a property value. */
export function CellDisplay({
  prop,
  row,
  data,
  wrap = false,
}: {
  prop: PropertyDef;
  row: Row;
  data: DatabaseData;
  wrap?: boolean;
}) {
  const v = getRowValue(row, prop);
  switch (prop.type) {
    case "title":
      return <span className={cn("font-medium", !wrap && "truncate")}>{pageTitle(row.title)}</span>;
    case "checkbox":
      return (
        <span
          className={cn(
            "flex size-4 items-center justify-center rounded-[3px] border",
            v === true ? "border-primary bg-primary text-white" : "border-foreground/30",
          )}
        >
          {v === true && <Check className="size-3" strokeWidth={3} />}
        </span>
      );
    case "number":
      return typeof v === "number" ? (
        <span className={cn("tabular-nums", !wrap && "ml-auto")}>{formatNumber(v, prop.config.numberFormat)}</span>
      ) : null;
    case "select":
    case "status": {
      const o = prop.config.options?.find((x) => x.id === v);
      return o ? <OptionPill name={o.name} color={o.color} /> : null;
    }
    case "multi_select": {
      const ids = Array.isArray(v) ? v : [];
      return (
        <span className={cn("flex gap-1", wrap ? "flex-wrap" : "overflow-hidden")}>
          {ids.map((id) => {
            const o = prop.config.options?.find((x) => x.id === id);
            return o ? <OptionPill key={id} name={o.name} color={o.color} /> : null;
          })}
        </span>
      );
    }
    case "date":
      return isDateValue(v) ? (
        <span className="truncate">{v.end ? `${fmtDate(v.start)} → ${fmtDate(v.end)}` : fmtDate(v.start)}</span>
      ) : null;
    case "created_time":
    case "last_edited_time":
      return typeof v === "string" ? <span className="truncate text-muted-foreground">{fmtDate(v, true)}</span> : null;
    case "url":
      return typeof v === "string" && v ? (
        <a
          href={/^https?:\/\//.test(v) ? v : `https://${v}`}
          target="_blank"
          rel="noreferrer"
          onClick={(e) => e.stopPropagation()}
          className="truncate underline decoration-foreground/30 underline-offset-2"
        >
          {v}
        </a>
      ) : null;
    case "email":
      return typeof v === "string" && v ? (
        <a
          href={`mailto:${v}`}
          onClick={(e) => e.stopPropagation()}
          className="truncate underline decoration-foreground/30 underline-offset-2"
        >
          {v}
        </a>
      ) : null;
    case "person": {
      const ids = Array.isArray(v) ? v : [];
      return (
        <span className="flex gap-2 overflow-hidden">
          {ids.map((id) => {
            const m = data.members.find((x) => x.id === id);
            return m ? <PersonChip key={id} name={m.name} /> : null;
          })}
        </span>
      );
    }
    case "relation":
      return <RelationDisplay prop={prop} ids={Array.isArray(v) ? v : []} />;
    default:
      return typeof v === "string" ? <span className={cn(!wrap && "truncate", "whitespace-pre-wrap")}>{v}</span> : null;
  }
}

export function PersonChip({ name }: { name: string }) {
  return (
    <span className="flex items-center gap-1.5 truncate">
      <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-secondary text-[10px] font-medium">
        {name[0]?.toUpperCase()}
      </span>
      <span className="truncate">{name}</span>
    </span>
  );
}

function RelationDisplay({ prop, ids }: { prop: PropertyDef; ids: string[] }) {
  const target = prop.config.relationDatabaseId;
  const { data } = useDatabaseQuery(target ?? "");
  if (!target || !ids.length) return null;
  return (
    <span className="flex gap-2 overflow-hidden">
      {ids.map((id) => {
        const r = data?.rows.find((x) => x.id === id);
        return (
          <span
            key={id}
            className="flex items-center gap-1 truncate underline decoration-foreground/20 underline-offset-2"
          >
            <PageIcon icon={r?.icon} size={14} />
            {r ? pageTitle(r.title) : "…"}
          </span>
        );
      })}
    </span>
  );
}

/**
 * Editable cell. `variant="table"`: table cell; `"panel"`: property panel row.
 */
export function PropertyCell({
  prop,
  row,
  data,
  canEdit,
  onChange,
  onConfigChange,
  onOpenRow,
  variant = "table",
  className,
}: {
  prop: PropertyDef;
  row: Row;
  data: DatabaseData;
  canEdit: boolean;
  onChange: (v: PropertyValue) => void;
  onConfigChange: (options: SelectOption[]) => void;
  onOpenRow?: () => void;
  variant?: "table" | "panel";
  className?: string;
}) {
  const [editing, setEditing] = useState(false);
  const v = getRowValue(row, prop);
  const editable = canEdit && !prop.readOnly && !READONLY_TYPES.has(prop.type);
  const base = cn(
    "relative flex w-full min-w-0 items-center gap-1 text-sm",
    variant === "table" ? "h-full min-h-[33px] px-2 py-1.5" : "min-h-[34px] rounded px-1.5 py-1 ui-hover",
    editable && "cursor-pointer",
    className,
  );
  const empty = <span className="text-faint">{variant === "panel" ? "Empty" : ""}</span>;
  const display = <CellDisplay prop={prop} row={row} data={data} wrap={variant === "panel"} />;
  const hasValue = v !== null && v !== undefined && v !== "" && !(Array.isArray(v) && v.length === 0);

  // A property reserved to a feature may have its own editor.
  const key = prop.config.systemKey;
  const FeatureCell = canEdit && prop.readOnly && data.feature && key ? featureUI[data.feature]?.cells?.[key] : null;
  if (FeatureCell) {
    return (
      <FeatureCell prop={prop} row={row} data={data} className={cn(base, "cursor-pointer")}>
        {hasValue ? display : empty}
      </FeatureCell>
    );
  }

  if (prop.type === "checkbox") {
    return (
      <div className={base} onClick={() => editable && onChange(!(v === true))} data-testid={`cell-${prop.type}`}>
        {display}
      </div>
    );
  }

  if (INPUT_TYPES.has(prop.type) && editing && editable) {
    const initial =
      prop.type === "title" ? row.title : typeof v === "number" ? String(v) : typeof v === "string" ? v : "";
    return (
      <div className={cn(base, "p-0")}>
        <textarea
          autoFocus
          rows={1}
          defaultValue={initial}
          data-testid="cell-input"
          onFocus={(e) => e.currentTarget.setSelectionRange(e.currentTarget.value.length, e.currentTarget.value.length)}
          className="absolute top-0 left-0 z-20 min-h-full w-full min-w-[200px] resize-none rounded-sm bg-popover px-2 py-1.5 text-sm shadow-lg ring-1 ring-foreground/15 outline-none"
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              e.currentTarget.blur();
            }
            if (e.key === "Escape") setEditing(false);
          }}
          onBlur={(e) => {
            const raw = e.currentTarget.value;
            setEditing(false);
            if (raw === initial) return;
            onChange(prop.type === "number" ? (raw.trim() === "" ? null : Number(raw.replace(",", "."))) : raw);
          }}
        />
        <div className="invisible px-2 py-1.5">{display}</div>
      </div>
    );
  }

  if (POPOVER_TYPES.has(prop.type) && editable) {
    return (
      <Popover open={editing} onOpenChange={setEditing}>
        <PopoverTrigger nativeButton={false} render={<div className={base} data-testid={`cell-${prop.type}`} />}>
          {hasValue ? display : empty}
        </PopoverTrigger>
        <PopoverContent
          align="start"
          sideOffset={variant === "table" ? -33 : 2}
          className={cn(prop.type === "date" ? "w-auto" : "w-auto")}
        >
          <ValueEditor
            prop={prop}
            value={v}
            data={data}
            onChange={onChange}
            onConfigChange={onConfigChange}
            canEdit={canEdit}
          />
        </PopoverContent>
      </Popover>
    );
  }

  return (
    <div
      className={cn(base, "group/cell")}
      onClick={() => editable && setEditing(true)}
      data-testid={`cell-${prop.type}`}
    >
      {prop.type === "title" && <PageIcon icon={row.icon} size={16} className="mr-0.5" />}
      {hasValue || prop.type === "title" ? display : empty}
      {prop.type === "title" && onOpenRow && (
        <button
          type="button"
          data-testid="open-row"
          onClick={(e) => {
            e.stopPropagation();
            onOpenRow();
          }}
          className="absolute top-1/2 right-1 hidden -translate-y-1/2 items-center gap-1 rounded border bg-background px-1.5 py-0.5 text-xs font-medium text-muted-foreground shadow-sm group-hover/row:flex hover:bg-secondary"
        >
          <Maximize2 className="size-3" /> OPEN
        </button>
      )}
    </div>
  );
}

function ValueEditor({
  prop,
  value,
  data,
  onChange,
  onConfigChange,
  canEdit,
}: {
  prop: PropertyDef;
  value: PropertyValue;
  data: DatabaseData;
  onChange: (v: PropertyValue) => void;
  onConfigChange: (options: SelectOption[]) => void;
  canEdit: boolean;
}) {
  switch (prop.type) {
    case "select":
    case "status":
    case "multi_select":
      return (
        <OptionPicker
          prop={prop}
          canEdit={canEdit}
          value={Array.isArray(value) ? value : typeof value === "string" ? [value] : []}
          onChange={(ids) => onChange(prop.type === "multi_select" ? ids : (ids[0] ?? null))}
          onConfigChange={onConfigChange}
        />
      );
    case "date":
      return <DateEditor value={isDateValue(value) ? value : null} onChange={onChange} />;
    case "person": {
      const ids = Array.isArray(value) ? value : [];
      return (
        <div className="-m-1.5 w-60 p-1">
          {data.members.map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => onChange(ids.includes(m.id) ? ids.filter((x) => x !== m.id) : [...ids, m.id])}
              className="flex h-8 w-full items-center gap-2 rounded px-2 text-sm ui-hover"
            >
              <PersonChip name={m.name} />
              <span className="flex-1" />
              {ids.includes(m.id) && <Check className="size-4" />}
            </button>
          ))}
        </div>
      );
    }
    case "relation":
      return <RelationEditor prop={prop} value={Array.isArray(value) ? value : []} onChange={onChange} />;
    default:
      return null;
  }
}

function DateEditor({
  value,
  onChange,
}: {
  value: { start: string; end?: string | null } | null;
  onChange: (v: PropertyValue) => void;
}) {
  const selected = value ? parseISO(value.start) : undefined;
  return (
    <div className="-m-1" data-testid="date-editor">
      <div className="flex items-center gap-1 px-1 pb-1">
        <input
          type="date"
          value={value?.start ?? ""}
          onChange={(e) => onChange(e.target.value ? { start: e.target.value } : null)}
          className="h-7 flex-1 rounded border border-input bg-muted px-2 text-sm outline-none"
        />
      </div>
      <Calendar
        mode="single"
        locale={enUS}
        selected={selected}
        defaultMonth={selected}
        onSelect={(d) => onChange(d ? { start: format(d, "yyyy-MM-dd") } : null)}
      />
      {value && (
        <button
          type="button"
          onClick={() => onChange(null)}
          className="mt-1 h-7 w-full rounded px-2 text-left text-sm ui-hover"
        >
          Clear
        </button>
      )}
    </div>
  );
}

function RelationEditor({
  prop,
  value,
  onChange,
}: {
  prop: PropertyDef;
  value: string[];
  onChange: (v: PropertyValue) => void;
}) {
  const single = prop.config.relationLimit === 1;
  return (
    <RelationPicker
      databaseId={prop.config.relationDatabaseId}
      value={value}
      onToggle={(id) => {
        if (value.includes(id)) onChange(value.filter((x) => x !== id));
        else onChange(single ? [id] : [...value, id]);
      }}
    />
  );
}

/** Searchable list of the rows of a linked database, preceded by the `$name` values when given. */
export function RelationPicker({
  databaseId,
  value,
  dynamic = {},
  onToggle,
}: {
  databaseId: string | undefined;
  value: string[];
  dynamic?: DynamicFilterValues;
  onToggle: (id: string) => void;
}) {
  const { data } = useDatabaseQuery(databaseId ?? "");
  const [q, setQ] = useState("");
  if (!databaseId)
    return (
      <div className="p-2 text-sm text-muted-foreground">Choose a target database in the property menu first.</div>
    );
  const matches = (label: string) => label.toLowerCase().includes(q.toLowerCase());
  const items = [
    ...Object.entries(dynamic).map(([id, d]) => ({ id, label: d.label, icon: null })),
    ...(data?.rows ?? []).map((r) => ({ id: r.id, label: pageTitle(r.title), icon: r.icon })),
  ].filter((i) => matches(i.label));
  return (
    <div className="-m-1.5 w-72 p-1" data-testid="relation-picker">
      <input
        autoFocus
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder="Search a page…"
        className="mb-1 h-7 w-full rounded border border-input bg-muted px-2 text-sm outline-none"
      />
      <div className="max-h-64 overflow-y-auto">
        {items.map((i) => (
          <button
            key={i.id}
            type="button"
            onClick={() => onToggle(i.id)}
            className="flex h-7 w-full items-center gap-2 rounded px-2 text-sm ui-hover"
          >
            {!Object.hasOwn(dynamic, i.id) && <PageIcon icon={i.icon} size={16} />}
            <span className="flex-1 truncate text-left">{i.label}</span>
            {value.includes(i.id) && <Check className="size-4" />}
          </button>
        ))}
      </div>
    </div>
  );
}
