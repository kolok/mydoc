"use client";
import { Plus } from "lucide-react";
import { coverStyle } from "@/components/page/covers";
import { CardBody } from "./card";
import { useDb } from "./context";
import { useViewRows } from "./table-view";

export function GalleryView({ search }: { search: string }) {
  const { openRow, canEdit, mutations } = useDb();
  const rows = useViewRows(search);
  return (
    <div className="grid grid-cols-[repeat(auto-fill,minmax(240px,1fr))] gap-4 pt-4 pb-4" data-testid="gallery-view">
      {rows.map((r) => (
        <button
          key={r.id}
          type="button"
          onClick={() => openRow(r.id)}
          className="flex flex-col overflow-hidden rounded-md bg-card text-left shadow-[0_1px_2px_rgba(15,15,15,0.1)] ring-1 ring-foreground/10 transition-colors hover:bg-secondary/60"
          data-testid="gallery-card"
        >
          <div className="h-[140px] w-full border-b bg-muted" style={r.coverUrl ? coverStyle(r.coverUrl) : undefined}>
            {!r.coverUrl && r.icon && <div className="flex h-full items-center justify-center text-5xl">{r.icon}</div>}
          </div>
          <div className="p-2.5">
            <CardBody row={r} />
          </div>
        </button>
      ))}
      {canEdit && (
        <button
          type="button"
          onClick={() => mutations.addRow.mutate({})}
          className="flex min-h-[200px] items-center justify-center gap-1.5 rounded-md text-sm text-faint ring-1 ring-foreground/10 notion-hover"
        >
          <Plus className="size-4" /> Nouvelle page
        </button>
      )}
    </div>
  );
}
