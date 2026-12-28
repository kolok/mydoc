"use client";
import { ArrowDownUp, ArrowUpDown, ChevronDown, Eye, EyeOff, Filter, Plus, Search, Settings2, X } from "lucide-react";
import { nanoid } from "nanoid";
import { useState } from "react";
import { MenuButton, MenuLabel, MenuSeparator } from "@/components/common/menu-item";
import { OptionPill } from "@/components/common/option-pill";
import { pageTitle } from "@/components/common/page-icon";
import { PropertyIcon } from "@/components/common/property-icon";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  canGroupBy,
  OPERATOR_LABELS,
  OPERATORS_BY_TYPE,
  operatorNeedsValue,
  VIEW_TYPES,
  type DynamicFilterValues,
  type Filter as FilterT,
  type FilterOperator,
  type PropertyDef,
  type Row,
} from "@/lib/database-engine";
import { useDatabaseQuery } from "@/hooks/use-database";
import { cn } from "@/lib/utils";
import { RelationPicker } from "./cells";
import { useDb } from "./context";
import { VIEW_META } from "./view-meta";

export function Toolbar({ search, onSearch }: { search: string; onSearch: (s: string) => void }) {
  const { view, data, updateConfig, addRow, canEdit, openRow } = useDb();
  const [searchOpen, setSearchOpen] = useState(Boolean(search));
  const filters = view.config.filters ?? [];
  const sorts = view.config.sorts ?? [];

  return (
    <div className="flex shrink-0 items-center gap-0.5 text-muted-foreground" data-testid="db-toolbar">
      <PropPicker
        title="Filter by"
        props={data.properties}
        onPick={(p) =>
          updateConfig({
            filters: [
              ...filters,
              { id: nanoid(6), propertyId: p.id, operator: OPERATORS_BY_TYPE[p.type][0], value: null },
            ],
          })
        }
        trigger={
          <button
            type="button"
            title="Filter"
            data-testid="add-filter"
            className={cn(
              "flex size-7 items-center justify-center rounded-md ui-hover",
              filters.length && "text-primary",
            )}
          >
            <Filter className="size-4" />
          </button>
        }
      />
      <PropPicker
        title="Sort by"
        props={data.properties.filter((p) => !sorts.some((s) => s.propertyId === p.id))}
        onPick={(p) => updateConfig({ sorts: [...sorts, { propertyId: p.id, direction: "asc" }] })}
        trigger={
          <button
            type="button"
            title="Sort"
            data-testid="add-sort"
            className={cn(
              "flex size-7 items-center justify-center rounded-md ui-hover",
              sorts.length && "text-primary",
            )}
          >
            <ArrowUpDown className="size-4" />
          </button>
        }
      />
      <div className="flex items-center">
        <button
          type="button"
          title="Search"
          onClick={() => setSearchOpen((o) => !o)}
          className="flex size-7 items-center justify-center rounded-md ui-hover"
        >
          <Search className="size-4" />
        </button>
        {searchOpen && (
          <input
            autoFocus
            value={search}
            onChange={(e) => onSearch(e.target.value)}
            onBlur={() => !search && setSearchOpen(false)}
            placeholder="Type to search…"
            data-testid="db-search"
            className="h-7 w-40 bg-transparent text-sm text-foreground outline-none"
          />
        )}
      </div>
      <ViewSettings />
      {canEdit && (
        <button
          type="button"
          data-testid="new-row"
          onClick={() => {
            addRow(undefined, (id) => view.type !== "table" && openRow(id));
          }}
          className="ml-1 flex h-7 items-center gap-1 rounded-md bg-primary pr-1.5 pl-2 text-sm font-medium text-primary-foreground hover:bg-[#0077d4]"
        >
          Nouveau <ChevronDown className="size-3.5 opacity-70" />
        </button>
      )}
    </div>
  );
}

function PropPicker({
  title,
  props,
  onPick,
  trigger,
}: {
  title: string;
  props: PropertyDef[];
  onPick: (p: PropertyDef) => void;
  trigger: React.ReactElement;
}) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger render={trigger} />
      <PopoverContent align="end" className="w-60 gap-0 p-1">
        <input
          autoFocus
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder={title}
          className="m-1 h-7 rounded border border-input bg-muted px-2 text-sm outline-none"
        />
        {props
          .filter((p) => p.name.toLowerCase().includes(q.toLowerCase()))
          .map((p) => (
            <MenuButton
              key={p.id}
              icon={<PropertyIcon type={p.type} />}
              onClick={() => {
                onPick(p);
                setOpen(false);
                setQ("");
              }}
            >
              {p.name}
            </MenuButton>
          ))}
      </PopoverContent>
    </Popover>
  );
}

/** Row of filter/sort chips below the toolbar. */
export function FilterSortBar() {
  const { view, data, updateConfig } = useDb();
  const filters = view.config.filters ?? [];
  const sorts = view.config.sorts ?? [];
  if (!filters.length && !sorts.length) return null;
  const propOf = (id: string) => data.properties.find((p) => p.id === id);

  return (
    <div className="flex flex-wrap items-center gap-1.5 border-b py-1.5" data-testid="filter-bar">
      {sorts.length > 0 && (
        <Popover>
          <PopoverTrigger
            render={
              <button
                type="button"
                className="flex h-6 items-center gap-1 rounded-full border border-primary/40 bg-primary/5 px-2 text-xs text-primary"
              />
            }
          >
            <ArrowDownUp className="size-3" />{" "}
            {sorts.length === 1 ? (propOf(sorts[0].propertyId)?.name ?? "Tri") : `${sorts.length} tris`}
            <ChevronDown className="size-3" />
          </PopoverTrigger>
          <PopoverContent align="start" className="w-80 gap-1 p-2">
            {sorts.map((s, i) => (
              <div key={s.propertyId} className="flex items-center gap-1.5 text-sm">
                <span className="flex-1 truncate">{propOf(s.propertyId)?.name}</span>
                <select
                  value={s.direction}
                  onChange={(e) =>
                    updateConfig({
                      sorts: sorts.map((x, j) => (j === i ? { ...x, direction: e.target.value as "asc" | "desc" } : x)),
                    })
                  }
                  className="h-7 rounded border border-input bg-background px-1 text-sm"
                >
                  <option value="asc">Ascending</option>
                  <option value="desc">Descending</option>
                </select>
                <button
                  type="button"
                  className="rounded p-1 ui-hover"
                  onClick={() => updateConfig({ sorts: sorts.filter((_, j) => j !== i) })}
                >
                  <X className="size-3.5" />
                </button>
              </div>
            ))}
            <button
              type="button"
              className="h-7 rounded px-1 text-left text-sm text-muted-foreground ui-hover"
              onClick={() => updateConfig({ sorts: [] })}
            >
              Clear sorts
            </button>
          </PopoverContent>
        </Popover>
      )}
      {sorts.length > 0 && filters.length > 0 && <div className="mx-1 h-4 w-px bg-border" />}
      {filters.map((f) => {
        const prop = propOf(f.propertyId);
        if (!prop) return null;
        return <FilterChip key={f.id} filter={f} prop={prop} />;
      })}
    </div>
  );
}

function filterSummary(f: FilterT, prop: PropertyDef, dynamic: DynamicFilterValues, linkedRows: Row[] | undefined) {
  if (!operatorNeedsValue(f.operator)) return OPERATOR_LABELS[f.operator];
  if (f.value === null || f.value === undefined || f.value === "") return "";
  if (["select", "status", "multi_select"].includes(prop.type)) {
    return prop.config.options?.find((o) => o.id === f.value)?.name ?? "";
  }
  if (prop.type === "relation") {
    const id = String(f.value);
    if (Object.hasOwn(dynamic, id)) return dynamic[id].label;
    const row = linkedRows?.find((r) => r.id === id);
    return row ? pageTitle(row.title) : "…";
  }
  return String(f.value);
}

function FilterChip({ filter, prop }: { filter: FilterT; prop: PropertyDef }) {
  const { view, updateConfig, data } = useDb();
  const filters = view.config.filters ?? [];
  const set = (patch: Partial<FilterT>) =>
    updateConfig({ filters: filters.map((x) => (x.id === filter.id ? { ...x, ...patch } : x)) });
  const linkedId = prop.type === "relation" ? prop.config.relationDatabaseId : undefined;
  const { data: linked } = useDatabaseQuery(linkedId ?? "");
  const summary = filterSummary(filter, prop, data.filterValues, linked?.rows);
  const isOptions = ["select", "status", "multi_select"].includes(prop.type);
  const isDate = ["date", "created_time", "last_edited_time"].includes(prop.type);

  return (
    <Popover defaultOpen={filter.value === null && operatorNeedsValue(filter.operator)}>
      <PopoverTrigger
        render={
          <button
            type="button"
            data-testid="filter-chip"
            className={cn(
              "flex h-6 max-w-[240px] items-center gap-1 rounded-full border px-2 text-xs",
              summary ? "border-primary/40 bg-primary/5 text-primary" : "text-muted-foreground",
            )}
          />
        }
      >
        <PropertyIcon type={prop.type} className="size-3" />
        <span className="truncate">
          {prop.name}
          {summary && `: ${summary}`}
        </span>
        <ChevronDown className="size-3 shrink-0" />
      </PopoverTrigger>
      <PopoverContent align="start" className="w-72 gap-1.5 p-2">
        <div className="flex items-center gap-1 text-xs text-muted-foreground">
          <span className="truncate">{prop.name}</span>
          <select
            value={filter.operator}
            onChange={(e) => set({ operator: e.target.value as FilterOperator })}
            className="h-6 rounded border-none bg-transparent text-xs font-medium text-foreground outline-none"
            data-testid="filter-operator"
          >
            {OPERATORS_BY_TYPE[prop.type].map((op) => (
              <option key={op} value={op}>
                {OPERATOR_LABELS[op]}
              </option>
            ))}
          </select>
          <span className="flex-1" />
          <button
            type="button"
            className="rounded p-1 ui-hover"
            title="Remove filter"
            onClick={() => updateConfig({ filters: filters.filter((x) => x.id !== filter.id) })}
          >
            <X className="size-3.5" />
          </button>
        </div>
        {operatorNeedsValue(filter.operator) &&
          (isOptions ? (
            <div className="max-h-60 overflow-y-auto" data-testid="filter-options">
              {(prop.config.options ?? []).map((o) => (
                <button
                  key={o.id}
                  type="button"
                  onClick={() => set({ value: filter.value === o.id ? null : o.id })}
                  className="flex h-7 w-full items-center gap-2 rounded px-1 ui-hover"
                >
                  <OptionPill name={o.name} color={o.color} />
                  <span className="flex-1" />
                  {filter.value === o.id && <span>✓</span>}
                </button>
              ))}
            </div>
          ) : prop.type === "relation" ? (
            <RelationPicker
              databaseId={linkedId}
              value={filter.value ? [String(filter.value)] : []}
              dynamic={prop.config.systemKey ? data.filterValues : undefined}
              onToggle={(id) => set({ value: filter.value === id ? null : id })}
            />
          ) : prop.type === "person" ? (
            <select
              value={String(filter.value ?? "")}
              onChange={(e) => set({ value: e.target.value || null })}
              className="h-7 rounded border border-input bg-background px-1 text-sm"
            >
              <option value="">Choose…</option>
              {data.members.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                </option>
              ))}
            </select>
          ) : (
            <input
              autoFocus
              type={isDate ? "date" : prop.type === "number" ? "number" : "text"}
              defaultValue={filter.value === null || filter.value === undefined ? "" : String(filter.value)}
              onChange={(e) => set({ value: e.target.value })}
              placeholder="Enter a value…"
              data-testid="filter-value"
              className="h-7 rounded border border-input bg-muted px-2 text-sm outline-none"
            />
          ))}
      </PopoverContent>
    </Popover>
  );
}

/** View « … » menu: layout, visible properties, grouping, calendar date. */
function ViewSettings() {
  const { view, data, updateConfig, mutations, canEdit } = useDb();
  const hidden = new Set(view.config.hiddenProperties ?? []);
  const groupable = data.properties.filter(canGroupBy);
  const dateProps = data.properties.filter((p) => ["date", "created_time", "last_edited_time"].includes(p.type));

  return (
    <Popover>
      <PopoverTrigger
        render={
          <button
            type="button"
            title="View settings"
            data-testid="view-settings"
            className="flex size-7 items-center justify-center rounded-md ui-hover"
          />
        }
      >
        <Settings2 className="size-4" />
      </PopoverTrigger>
      <PopoverContent align="end" className="w-72 gap-0 p-1">
        <MenuLabel>Layout</MenuLabel>
        <div className="grid grid-cols-3 gap-1 px-1 pb-1">
          {VIEW_TYPES.map((t) => {
            const Icon = VIEW_META[t].icon;
            return (
              <button
                key={t}
                type="button"
                disabled={!canEdit}
                data-testid={`layout-${t}`}
                onClick={() =>
                  mutations.editView.mutate({
                    id: view.id,
                    type: t,
                    ...(t === "board" && !view.config.groupBy && groupable[0]
                      ? { config: { groupBy: groupable[0].id } }
                      : {}),
                    ...(t === "calendar" && !view.config.datePropertyId && dateProps[0]
                      ? { config: { datePropertyId: dateProps[0].id } }
                      : {}),
                  })
                }
                className={cn(
                  "flex flex-col items-center gap-1 rounded-md border p-2 text-xs ui-hover",
                  view.type === t && "border-primary text-primary",
                )}
              >
                <Icon className="size-4" />
                {VIEW_META[t].label}
              </button>
            );
          })}
        </div>
        {(view.type === "board" || view.type === "table") && (
          <div className="flex items-center gap-2 px-2 py-1 text-sm">
            <span className="flex-1">Group by</span>
            <select
              value={view.config.groupBy ?? ""}
              onChange={(e) => updateConfig({ groupBy: e.target.value || null })}
              className="h-7 max-w-[140px] rounded border border-input bg-background px-1 text-sm"
              data-testid="group-by"
            >
              {view.type === "table" && <option value="">None</option>}
              {groupable.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>
        )}
        {view.type === "calendar" && (
          <div className="flex items-center gap-2 px-2 py-1 text-sm">
            <span className="flex-1">Show by</span>
            <select
              value={view.config.datePropertyId ?? ""}
              onChange={(e) => updateConfig({ datePropertyId: e.target.value || null })}
              className="h-7 max-w-[140px] rounded border border-input bg-background px-1 text-sm"
            >
              {dateProps.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>
        )}
        <MenuSeparator />
        <MenuLabel>Properties</MenuLabel>
        <div className="max-h-64 overflow-y-auto">
          {data.properties.map((p) => (
            <MenuButton
              key={p.id}
              icon={<PropertyIcon type={p.type} />}
              disabled={p.type === "title"}
              onClick={() =>
                updateConfig({
                  hiddenProperties: hidden.has(p.id) ? [...hidden].filter((x) => x !== p.id) : [...hidden, p.id],
                })
              }
              right={hidden.has(p.id) ? <EyeOff className="size-3.5 text-faint" /> : <Eye className="size-3.5" />}
            >
              {p.name}
            </MenuButton>
          ))}
        </div>
        {canEdit && (
          <>
            <MenuSeparator />
            <MenuButton
              icon={<Plus className="size-4" />}
              onClick={() => mutations.createProperty.mutate({ name: "Text", type: "text" })}
            >
              New property
            </MenuButton>
          </>
        )}
      </PopoverContent>
    </Popover>
  );
}
