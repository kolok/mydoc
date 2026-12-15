"use client";
import { Plus } from "lucide-react";
import { PageIcon, pageTitle } from "@/components/common/page-icon";
import { getRowValue, isEmptyValue } from "@/lib/database-engine";
import { CellDisplay } from "./cells";
import { useDb } from "./context";
import { useViewRows } from "./table-view";

export function ListView({ search }: { search: string }) {
  const { visibleProps, data, openRow, canEdit, mutations } = useDb();
  const rows = useViewRows(search);
  const props = visibleProps.filter((p) => p.type !== "title");
  return (
    <div className="pt-1" data-testid="list-view">
      {rows.map((r) => (
        <button
          key={r.id}
          type="button"
          onClick={() => openRow(r.id)}
          className="flex h-9 w-full items-center gap-2 rounded-md px-1.5 text-left text-sm notion-hover"
          data-testid="list-item"
        >
          <PageIcon icon={r.icon} size={18} />
          <span className="min-w-0 flex-1 truncate font-medium">{pageTitle(r.title)}</span>
          <span className="flex shrink-0 items-center gap-3 text-xs text-muted-foreground [&_.opt]:text-xs">
            {props
              .filter((p) => !isEmptyValue(getRowValue(r, p)))
              .slice(0, 4)
              .map((p) => (
                <span key={p.id} className="flex max-w-[180px] items-center overflow-hidden">
                  <CellDisplay prop={p} row={r} data={data} />
                </span>
              ))}
          </span>
        </button>
      ))}
      {canEdit && (
        <button
          type="button"
          onClick={() => mutations.addRow.mutate({})}
          className="flex h-9 w-full items-center gap-2 rounded-md px-1.5 text-sm text-faint notion-hover"
        >
          <Plus className="size-4" /> Nouvelle page
        </button>
      )}
    </div>
  );
}
