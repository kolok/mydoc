"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { formatDistanceToNow } from "date-fns";
import { enUS } from "date-fns/locale";
import { Trash2, Undo2 } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { toast } from "sonner";
import { PageIcon, pageTitle } from "@/components/common/page-icon";
import { qk, usePageMutations } from "@/hooks/queries";
import { orRefused } from "@/lib/refusal";
import { deletePagePermanently, getTrash } from "@/server/actions/pages";

export function TrashPanel({ workspaceId }: { workspaceId: string }) {
  const qc = useQueryClient();
  const [q, setQ] = useState("");
  const { data = [], isLoading } = useQuery({ queryKey: qk.trash(workspaceId), queryFn: () => getTrash(workspaceId) });
  const { restore } = usePageMutations(workspaceId);
  const destroy = useMutation({
    mutationFn: (id: string) => orRefused(deletePagePermanently(id)),
    onError: (e) => toast.error(e instanceof Error ? e.message : "An error occurred"),
    onSettled: () => qc.invalidateQueries({ queryKey: qk.trash(workspaceId) }),
  });
  const items = data.filter((p) => p.title.toLowerCase().includes(q.toLowerCase()));

  return (
    <div className="flex max-h-[60vh] flex-col" data-testid="trash-panel">
      <div className="border-b p-2">
        <input
          autoFocus
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search trash"
          className="h-7 w-full rounded-md border border-input bg-muted px-2 text-sm outline-none"
        />
      </div>
      <div className="scrollbar-thin flex-1 overflow-y-auto p-1">
        {isLoading && <div className="p-3 text-sm text-muted-foreground">Loading…</div>}
        {!isLoading && items.length === 0 && (
          <div className="flex flex-col items-center gap-1 p-6 text-sm text-muted-foreground">
            <Trash2 className="size-6" /> No pages in trash
          </div>
        )}
        {items.map((p) => (
          <div
            key={p.id}
            className="group flex items-center gap-2 rounded-md px-2 py-1 ui-hover"
            data-testid="trash-item"
          >
            <PageIcon icon={p.icon} kind={p.kind} size={16} />
            <Link href={`/${workspaceId}/${p.id}`} className="min-w-0 flex-1">
              <div className="truncate text-sm">{pageTitle(p.title)}</div>
              <div className="truncate text-xs text-muted-foreground">
                {p.parent_title !== null ? `${pageTitle(p.parent_title)} · ` : ""}
                {formatDistanceToNow(new Date(p.archived_at), { addSuffix: true, locale: enUS })}
              </div>
            </Link>
            <button
              type="button"
              title="Restore"
              data-testid="trash-restore"
              onClick={() => restore.mutate(p.id)}
              className="flex size-6 items-center justify-center rounded hover:bg-hover"
            >
              <Undo2 className="size-4 text-muted-foreground" />
            </button>
            <button
              type="button"
              title="Delete permanently"
              onClick={() => {
                if (confirm("Permanently delete this page?")) destroy.mutate(p.id);
              }}
              className="flex size-6 items-center justify-center rounded hover:bg-hover"
            >
              <Trash2 className="size-4 text-muted-foreground" />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
