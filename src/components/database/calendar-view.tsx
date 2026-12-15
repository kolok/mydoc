"use client";
import {
  DndContext,
  PointerSensor,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  addMonths,
  eachDayOfInterval,
  endOfMonth,
  endOfWeek,
  format,
  isSameMonth,
  isToday,
  startOfMonth,
  startOfWeek,
  subMonths,
} from "date-fns";
import { fr } from "date-fns/locale";
import { ChevronLeft, ChevronRight, Plus } from "lucide-react";
import { useMemo, useState } from "react";
import { getRowValue, isDateValue, type Row } from "@/lib/database-engine";
import { cn } from "@/lib/utils";
import { CardBody } from "./card";
import { useDb } from "./context";
import { useViewRows } from "./table-view";

const WEEKDAYS = ["Lun", "Mar", "Mer", "Jeu", "Ven", "Sam", "Dim"];

export function CalendarView({ search }: { search: string }) {
  const { view, data, mutations, canEdit } = useDb();
  const rows = useViewRows(search);
  const [month, setMonth] = useState(() => startOfMonth(new Date()));
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 5 } }));
  const dateProp = data.properties.find((p) => p.id === view.config.datePropertyId);
  const editableDate = canEdit && dateProp?.type === "date";

  const days = useMemo(
    () =>
      eachDayOfInterval({
        start: startOfWeek(startOfMonth(month), { weekStartsOn: 1 }),
        end: endOfWeek(endOfMonth(month), { weekStartsOn: 1 }),
      }),
    [month],
  );
  const byDay = useMemo(() => {
    const map = new Map<string, Row[]>();
    if (!dateProp) return map;
    for (const r of rows) {
      const v = getRowValue(r, dateProp);
      const d = isDateValue(v) ? v.start : typeof v === "string" ? v : null;
      if (!d) continue;
      const k = d.slice(0, 10);
      if (!map.has(k)) map.set(k, []);
      map.get(k)!.push(r);
    }
    return map;
  }, [rows, dateProp]);

  if (!dateProp)
    return (
      <div className="py-8 text-center text-sm text-muted-foreground">
        Ajoutez une propriété Date pour utiliser le calendrier.
      </div>
    );

  const onDragEnd = (e: DragEndEvent) => {
    if (!e.over || !editableDate) return;
    const day = String(e.over.id).replace("day:", "");
    mutations.setCell.mutate({ rowId: String(e.active.id), propertyId: dateProp.id, value: { start: day } });
  };

  return (
    <div className="pt-2" data-testid="calendar-view">
      <div className="flex items-center gap-2 pb-2">
        <h3 className="flex-1 text-base font-semibold capitalize">{format(month, "MMMM yyyy", { locale: fr })}</h3>
        <button
          type="button"
          className="rounded px-2 py-0.5 text-sm notion-hover"
          onClick={() => setMonth(startOfMonth(new Date()))}
        >
          Aujourd&apos;hui
        </button>
        <button
          type="button"
          aria-label="Mois précédent"
          className="rounded p-1 notion-hover"
          onClick={() => setMonth((m) => subMonths(m, 1))}
        >
          <ChevronLeft className="size-4" />
        </button>
        <button
          type="button"
          aria-label="Mois suivant"
          className="rounded p-1 notion-hover"
          onClick={() => setMonth((m) => addMonths(m, 1))}
        >
          <ChevronRight className="size-4" />
        </button>
      </div>
      <div className="grid grid-cols-7 border-b text-xs text-muted-foreground">
        {WEEKDAYS.map((d) => (
          <div key={d} className="px-2 py-1 text-center">
            {d}
          </div>
        ))}
      </div>
      <DndContext sensors={sensors} onDragEnd={onDragEnd}>
        <div className="grid grid-cols-7 border-l">
          {days.map((d) => {
            const key = format(d, "yyyy-MM-dd");
            return (
              <Day
                key={key}
                date={d}
                dayKey={key}
                inMonth={isSameMonth(d, month)}
                rows={byDay.get(key) ?? []}
                onAdd={
                  editableDate
                    ? () => mutations.addRow.mutate({ properties: { [dateProp.id]: { start: key } } })
                    : undefined
                }
              />
            );
          })}
        </div>
      </DndContext>
    </div>
  );
}

function Day({
  date,
  dayKey,
  inMonth,
  rows,
  onAdd,
}: {
  date: Date;
  dayKey: string;
  inMonth: boolean;
  rows: Row[];
  onAdd?: () => void;
}) {
  const { setNodeRef, isOver } = useDroppable({ id: `day:${dayKey}` });
  return (
    <div
      ref={setNodeRef}
      className={cn(
        "group/day min-h-[110px] border-r border-b p-1",
        !inMonth && "bg-muted/40",
        isOver && "bg-primary/10",
      )}
      data-testid="calendar-day"
      data-day={dayKey}
    >
      <div className="flex items-center justify-between">
        {onAdd ? (
          <button
            type="button"
            onClick={onAdd}
            aria-label="Ajouter"
            className="invisible rounded p-0.5 text-faint group-hover/day:visible hover:bg-hover"
          >
            <Plus className="size-3.5" />
          </button>
        ) : (
          <span />
        )}
        <span
          className={cn(
            "flex size-6 items-center justify-center rounded-full text-xs",
            isToday(date) ? "bg-[#eb5757] font-medium text-white" : inMonth ? "text-foreground" : "text-faint",
          )}
        >
          {format(date, "d")}
        </span>
      </div>
      <div className="mt-0.5 flex flex-col gap-1">
        {rows.map((r) => (
          <CalendarCard key={r.id} row={r} />
        ))}
      </div>
    </div>
  );
}

function CalendarCard({ row }: { row: Row }) {
  const { openRow, canEdit } = useDb();
  const { setNodeRef, attributes, listeners, transform, isDragging } = useDraggable({ id: row.id, disabled: !canEdit });
  return (
    <div
      ref={setNodeRef}
      {...attributes}
      {...listeners}
      onClick={() => openRow(row.id)}
      style={transform ? { transform: `translate(${transform.x}px, ${transform.y}px)` } : undefined}
      className={cn(
        "cursor-pointer rounded bg-card px-1.5 py-1 shadow-[0_1px_2px_rgba(15,15,15,0.1)] ring-1 ring-foreground/10 hover:bg-secondary/60",
        isDragging && "z-20 opacity-80 shadow-lg",
      )}
      data-testid="calendar-card"
    >
      <CardBody row={row} compact />
    </div>
  );
}
