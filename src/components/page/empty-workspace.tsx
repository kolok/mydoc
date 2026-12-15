"use client";
import { FilePlus } from "lucide-react";
import { usePageMutations } from "@/hooks/queries";

export function EmptyWorkspace({ workspaceId }: { workspaceId: string }) {
  const { create } = usePageMutations(workspaceId);
  return (
    <div className="flex h-full flex-col items-center justify-center gap-3 text-muted-foreground">
      <div className="text-5xl">📄</div>
      <p className="text-sm">Select a page in the sidebar, or create one.</p>
      <button
        type="button"
        onClick={() => create.mutate({ workspaceId })}
        className="flex items-center gap-1.5 rounded-md bg-primary px-3 py-1.5 text-sm text-primary-foreground"
      >
        <FilePlus className="size-4" /> New page
      </button>
    </div>
  );
}
