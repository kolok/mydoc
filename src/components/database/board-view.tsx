"use client";
import {
  DndContext,
  DragOverlay,
  PointerSensor,
  pointerWithin,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import { Plus } from "lucide-react";
import { useState } from "react";
import { OptionPill } from "@/components/common/option-pill";
import { getRowValue, groupRows, NO_VALUE, valueForGroup, type Group, type Row } from "@/lib/database-engine";
import { cn } from "@/lib/utils";
import { CardBody } from "./card";
import { useDb } from "./context";
import { useViewRows } from "./table-view";

export function BoardView({ search }: { search: string }) {
  const { view, data, mutations, canEdit } = useDb();
  const rows = useViewRows(search);
  const [dragId, setDragId] = useState<string | null>(null);
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 5 } }));
  const groupProp = data.properties.find((p) => p.id === view.config.groupBy);

  if (!groupProp) {
    return (
      <div className="py-8 text-center text-sm text-muted-foreground">
        Choisissez une propriété de regroupement dans les paramètres de la vue.
      </div>
    );
  }
  const groups = groupRows(rows, groupProp).filter(
    (g) => g.key !== NO_VALUE || g.rows.length > 0 || groupProp.type === "checkbox",
  );

  const onDragEnd = (e: DragEndEvent) => {
    setDragId(null);
    if (!e.over) return;
    const rowId = String(e.active.id);
    const overId = String(e.over.id);
    const row = rows.find((r) => r.id === rowId);
    if (!row) return;
    let targetKey: string;
    let beforeId: string | null = null;
    if (overId.startsWith("col:")) targetKey = overId.slice(4);
    else {
      const g = groups.find((x) => x.rows.some((r) => r.id === overId));
      if (!g) return;
      targetKey = g.key;
      beforeId = overId;
    }
    const current = getRowValue(row, groupProp);
    const currentKeys = Array.isArray(current)
      ? current
      : current === true
        ? ["true"]
        : current === false || current === null
          ? [groupProp.type === "checkbox" ? "false" : NO_VALUE]
          : [String(current)];
    if (!currentKeys.includes(targetKey)) {
      mutations.setCell.mutate({ rowId, propertyId: groupProp.id, value: valueForGroup(groupProp, targetKey) });
    }
    if (beforeId && beforeId !== rowId && !view.config.sorts?.length) mutations.reorderRow.mutate({ rowId, beforeId });
  };

  const dragged = dragId ? rows.find((r) => r.id === dragId) : null;

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={pointerWithin}
      onDragStart={(e) => setDragId(String(e.active.id))}
      onDragEnd={onDragEnd}
      onDragCancel={() => setDragId(null)}
    >
      <div className="scrollbar-thin flex gap-3 overflow-x-auto pt-3 pb-4" data-testid="board-view">
        {groups.map((g) => (
          <Column key={g.key} group={g} groupPropId={groupProp.id} canEdit={canEdit} />
        ))}
      </div>
      <DragOverlay dropAnimation={null}>
        {dragged && (
          <div className="w-[260px] rotate-2 rounded-md bg-card p-2.5 shadow-xl ring-1 ring-foreground/10">
            <CardBody row={dragged} exclude={groupProp.id} />
          </div>
        )}
      </DragOverlay>
    </DndContext>
  );
}

function Column({ group, groupPropId, canEdit }: { group: Group; groupPropId: string; canEdit: boolean }) {
  const { mutations, data } = useDb();
  const { setNodeRef, isOver } = useDroppable({ id: `col:${group.key}` });
  const groupProp = data.properties.find((p) => p.id === groupPropId)!;
  return (
    <div
      ref={setNodeRef}
      className={cn("flex w-[260px] shrink-0 flex-col gap-1.5 rounded-lg p-1", isOver && "bg-hover")}
      data-testid="board-column"
      data-group={group.label}
    >
      <div className="flex h-7 items-center gap-2 px-1 text-sm">
        <OptionPill name={group.label} color={group.color} />
        <span className="text-faint">{group.rows.length}</span>
      </div>
      {group.rows.map((r) => (
        <BoardCard key={r.id} row={r} excludeId={groupPropId} />
      ))}
      {canEdit && (
        <button
          type="button"
          onClick={() =>
            mutations.addRow.mutate({ properties: { [groupPropId]: valueForGroup(groupProp, group.key) } })
          }
          className="flex h-8 items-center gap-1.5 rounded-md px-2 text-sm text-faint notion-hover"
          data-testid="board-new"
        >
          <Plus className="size-4" /> Nouvelle page
        </button>
      )}
    </div>
  );
}

function BoardCard({ row, excludeId }: { row: Row; excludeId: string }) {
  const { openRow, canEdit } = useDb();
  const drag = useDraggable({ id: row.id, disabled: !canEdit });
  const drop = useDroppable({ id: row.id });
  return (
    <div
      ref={(el) => {
        drag.setNodeRef(el);
        drop.setNodeRef(el);
      }}
      {...drag.attributes}
      {...drag.listeners}
      onClick={() => openRow(row.id)}
      data-testid="board-card"
      className={cn(
        "cursor-pointer rounded-md bg-card p-2.5 shadow-[0_1px_2px_rgba(15,15,15,0.1)] ring-1 ring-foreground/10 transition-colors hover:bg-secondary/60",
        drag.isDragging && "opacity-30",
        drop.isOver && !drag.isDragging && "ring-2 ring-primary/50",
      )}
    >
      <CardBody row={row} exclude={excludeId} />
    </div>
  );
}
