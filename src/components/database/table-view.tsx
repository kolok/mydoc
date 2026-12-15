"use client";
import { closestCenter, DndContext, PointerSensor, useSensor, useSensors, type DragEndEvent } from "@dnd-kit/core";
import { SortableContext, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { ChevronRight, GripVertical, Plus, Trash2 } from "lucide-react";
import { useMemo, useRef, useState } from "react";
import { OptionPill } from "@/components/common/option-pill";
import { PropertyIcon } from "@/components/common/property-icon";
import {
  applyView,
  groupRows,
  valueForGroup,
  type PropertyDef,
  type PropertyValue,
  type Row,
} from "@/lib/database-engine";
import { cn } from "@/lib/utils";
import { PropertyCell } from "./cells";
import { useDb } from "./context";
import { AddPropertyButton, PropertyMenu } from "./property-menu";

const DEFAULT_WIDTH = 200;
const TITLE_WIDTH = 280;

export function useViewRows(search: string) {
  const { data, view } = useDb();
  return useMemo(
    () => applyView(data.rows, data.properties, view.config, search),
    [data.rows, data.properties, view.config, search],
  );
}

export function TableView({ search }: { search: string }) {
  const { view, data, visibleProps, canEdit, mutations, updateConfig } = useDb();
  const rows = useViewRows(search);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [widths, setWidths] = useState<Record<string, number>>({});
  const groupProp = view.config.groupBy ? data.properties.find((p) => p.id === view.config.groupBy) : undefined;
  const widthOf = (p: PropertyDef) =>
    widths[p.id] ?? view.config.widths?.[p.id] ?? (p.type === "title" ? TITLE_WIDTH : DEFAULT_WIDTH);
  const totalWidth = visibleProps.reduce((s, p) => s + widthOf(p), 0);

  const startResize = (p: PropertyDef, e: React.PointerEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const startX = e.clientX;
    const startW = widthOf(p);
    let w = startW;
    const move = (ev: PointerEvent) => {
      w = Math.max(80, startW + ev.clientX - startX);
      setWidths((s) => ({ ...s, [p.id]: w }));
    };
    const up = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      updateConfig({ widths: { ...(view.config.widths ?? {}), [p.id]: w } });
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
  };

  const toggleSelect = (id: string) =>
    setSelected((s) => {
      const n = new Set(s);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });

  return (
    <div className="relative" data-testid="table-view">
      {selected.size > 0 && (
        <div
          className="absolute -top-10 left-0 z-10 flex h-8 items-center gap-2 rounded-md bg-popover px-2 text-sm shadow-md ring-1 ring-foreground/10"
          data-testid="selection-bar"
        >
          <span className="text-primary">{selected.size} sélectionnée(s)</span>
          <button
            type="button"
            className="flex items-center gap-1 rounded px-1.5 py-0.5 notion-hover"
            onClick={() => {
              mutations.deleteRows.mutate([...selected]);
              setSelected(new Set());
            }}
          >
            <Trash2 className="size-3.5" /> Supprimer
          </button>
        </div>
      )}
      <div className="scrollbar-thin overflow-x-auto pb-2">
        <div style={{ minWidth: totalWidth + 140 }}>
          {/* En-tête */}
          <div className="flex h-[34px] border-b text-sm text-muted-foreground">
            <div className="w-8 shrink-0" />
            {visibleProps.map((p) => (
              <div
                key={p.id}
                className="relative flex shrink-0 items-stretch border-r last:border-r-0"
                style={{ width: widthOf(p) }}
              >
                <PropertyMenu
                  prop={p}
                  trigger={
                    <button
                      type="button"
                      className="flex min-w-0 flex-1 items-center gap-1.5 px-2 text-left notion-hover"
                      data-testid="column-header"
                    >
                      <PropertyIcon type={p.type} />
                      <span className="truncate">{p.name}</span>
                    </button>
                  }
                />
                <div
                  onPointerDown={(e) => startResize(p, e)}
                  className="absolute top-0 -right-[3px] z-10 h-full w-1.5 cursor-col-resize hover:bg-primary/40"
                />
              </div>
            ))}
            {canEdit && (
              <AddPropertyButton
                trigger={
                  <button
                    type="button"
                    aria-label="Ajouter une propriété"
                    data-testid="add-property"
                    className="flex w-9 shrink-0 items-center justify-center notion-hover"
                  >
                    <Plus className="size-4" />
                  </button>
                }
              />
            )}
            <div className="flex-1" />
          </div>
          {groupProp ? (
            groupRows(rows, groupProp).map((g) => (
              <GroupSection key={g.key} label={<OptionPill name={g.label} color={g.color} />} count={g.rows.length}>
                <RowList rows={g.rows} widthOf={widthOf} selected={selected} onToggle={toggleSelect} sortable={false} />
                {canEdit && (
                  <NewRowButton properties={{ [groupProp.id]: valueForGroup(groupProp, g.key) as PropertyValue }} />
                )}
              </GroupSection>
            ))
          ) : (
            <>
              <RowList
                rows={rows}
                widthOf={widthOf}
                selected={selected}
                onToggle={toggleSelect}
                sortable={canEdit && !view.config.sorts?.length && !search}
              />
              {canEdit && <NewRowButton />}
            </>
          )}
          <div className="flex h-8 items-center pl-8 text-xs text-faint">
            <span className="px-2">Nombre : {rows.length}</span>
          </div>
        </div>
      </div>
    </div>
  );
}

function GroupSection({
  label,
  count,
  children,
}: {
  label: React.ReactNode;
  count: number;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(true);
  return (
    <div className="mt-3" data-testid="table-group">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="flex h-8 items-center gap-1.5 rounded px-1 text-sm notion-hover"
      >
        <ChevronRight className={cn("size-4 text-muted-foreground transition-transform", open && "rotate-90")} />
        {label}
        <span className="text-faint">{count}</span>
      </button>
      {open && <div className="border-t">{children}</div>}
    </div>
  );
}

function NewRowButton({ properties }: { properties?: Record<string, PropertyValue> }) {
  const { mutations } = useDb();
  return (
    <button
      type="button"
      data-testid="table-new-row"
      onClick={() => mutations.addRow.mutate({ properties })}
      className="flex h-[33px] w-full items-center gap-1.5 border-b pl-9 text-sm text-faint notion-hover"
    >
      <Plus className="size-4" /> Nouvelle page
    </button>
  );
}

function RowList({
  rows,
  widthOf,
  selected,
  onToggle,
  sortable,
}: {
  rows: Row[];
  widthOf: (p: PropertyDef) => number;
  selected: Set<string>;
  onToggle: (id: string) => void;
  sortable: boolean;
}) {
  const { mutations } = useDb();
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 4 } }));
  const onDragEnd = (e: DragEndEvent) => {
    if (!e.over || e.active.id === e.over.id) return;
    const from = rows.findIndex((r) => r.id === e.active.id);
    const to = rows.findIndex((r) => r.id === e.over!.id);
    const target = rows[to];
    mutations.reorderRow.mutate(
      from < to
        ? { rowId: String(e.active.id), afterId: target.id }
        : { rowId: String(e.active.id), beforeId: target.id },
    );
  };
  const list = rows.map((r) => (
    <TableRow
      key={r.id}
      row={r}
      widthOf={widthOf}
      selected={selected.has(r.id)}
      onToggle={onToggle}
      sortable={sortable}
    />
  ));
  if (!sortable) return <div>{list}</div>;
  return (
    <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
      <SortableContext items={rows.map((r) => r.id)} strategy={verticalListSortingStrategy}>
        {list}
      </SortableContext>
    </DndContext>
  );
}

function TableRow({
  row,
  widthOf,
  selected,
  onToggle,
  sortable,
}: {
  row: Row;
  widthOf: (p: PropertyDef) => number;
  selected: boolean;
  onToggle: (id: string) => void;
  sortable: boolean;
}) {
  const { visibleProps, data, canEdit, mutations, openRow } = useDb();
  const s = useSortable({ id: row.id, disabled: !sortable });
  const ref = useRef<HTMLDivElement>(null);
  return (
    <div
      ref={(el) => {
        s.setNodeRef(el);
        ref.current = el;
      }}
      style={{ transform: CSS.Translate.toString(s.transform), transition: s.transition }}
      className={cn(
        "group/row relative flex border-b",
        selected && "bg-primary/5",
        s.isDragging && "z-10 bg-background opacity-80 shadow",
      )}
      data-testid="table-row"
      data-row-id={row.id}
    >
      <div className="flex w-8 shrink-0 items-center justify-end gap-0.5 pr-1 opacity-0 group-hover/row:opacity-100 has-[:checked]:opacity-100">
        {sortable && (
          <button
            type="button"
            {...s.attributes}
            {...s.listeners}
            aria-label="Déplacer"
            className="cursor-grab rounded text-faint hover:bg-hover"
          >
            <GripVertical className="size-4" />
          </button>
        )}
        {canEdit && (
          <input
            type="checkbox"
            checked={selected}
            onChange={() => onToggle(row.id)}
            className="size-3.5 accent-primary"
            aria-label="Sélectionner"
          />
        )}
      </div>
      {visibleProps.map((p) => (
        <div key={p.id} className="flex shrink-0 border-r last:border-r-0" style={{ width: widthOf(p) }}>
          <PropertyCell
            prop={p}
            row={row}
            data={data}
            canEdit={canEdit}
            onChange={(value) => mutations.setCell.mutate({ rowId: row.id, propertyId: p.id, value })}
            onConfigChange={(options) => mutations.editProperty.mutate({ id: p.id, config: { ...p.config, options } })}
            onOpenRow={p.type === "title" ? () => openRow(row.id) : undefined}
          />
        </div>
      ))}
      <div className="flex-1" />
    </div>
  );
}
