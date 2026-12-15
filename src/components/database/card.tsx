"use client";
import { PageIcon, pageTitle } from "@/components/common/page-icon";
import { getRowValue, isEmptyValue, type Row } from "@/lib/database-engine";
import { cn } from "@/lib/utils";
import { CellDisplay } from "./cells";
import { useDb } from "./context";

/** Contenu d'une carte (board, galerie, calendrier) : titre + propriétés visibles non vides. */
export function CardBody({ row, compact = false, exclude }: { row: Row; compact?: boolean; exclude?: string }) {
  const { visibleProps, data } = useDb();
  const props = visibleProps.filter(
    (p) => p.type !== "title" && p.id !== exclude && !isEmptyValue(getRowValue(row, p)),
  );
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <div className={cn("flex items-center gap-1.5 font-medium", compact ? "text-xs" : "text-sm")}>
        <PageIcon icon={row.icon} size={compact ? 13 : 16} />
        <span className="truncate">{pageTitle(row.title)}</span>
      </div>
      {!compact &&
        props.map((p) => (
          <div key={p.id} className="flex min-w-0 text-xs [&_.opt]:h-[18px] [&_.opt]:text-xs">
            <CellDisplay prop={p} row={row} data={data} />
          </div>
        ))}
    </div>
  );
}
