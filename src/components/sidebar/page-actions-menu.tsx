"use client";
import { Copy, ExternalLink, Link as LinkIcon, PencilLine, Star, StarOff, Trash2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { useShell } from "@/components/shell/shell-context";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Popover, PopoverContent } from "@/components/ui/popover";
import { usePageMutations, useSidebar } from "@/hooks/queries";

export function PageActionsMenu({ pageId, trigger }: { pageId: string; trigger: React.ReactElement }) {
  const { workspaceId } = useShell();
  const { data } = useSidebar(workspaceId);
  const m = usePageMutations(workspaceId);
  const [renaming, setRenaming] = useState(false);
  const page = data?.pages.find((p) => p.id === pageId);
  const isFav = data?.favorites.includes(pageId);
  const url = typeof window !== "undefined" ? `${window.location.origin}/${workspaceId}/${pageId}` : "";

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger render={trigger} />
        <DropdownMenuContent className="w-60" align="start">
          <DropdownMenuItem onClick={() => m.favorite.mutate(pageId)}>
            {isFav ? <StarOff /> : <Star />}
            {isFav ? "Retirer des favoris" : "Ajouter aux favoris"}
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem
            onClick={() => {
              navigator.clipboard.writeText(url);
              toast("Lien copié");
            }}
          >
            <LinkIcon /> Copier le lien
          </DropdownMenuItem>
          <DropdownMenuItem onClick={() => m.duplicate.mutate(pageId)}>
            <Copy /> Dupliquer
          </DropdownMenuItem>
          <DropdownMenuItem onClick={() => setTimeout(() => setRenaming(true), 50)}>
            <PencilLine /> Renommer
          </DropdownMenuItem>
          <DropdownMenuItem onClick={() => window.open(url, "_blank")}>
            <ExternalLink /> Ouvrir dans un nouvel onglet
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem variant="destructive" onClick={() => m.archive.mutate(pageId)} data-testid="menu-delete">
            <Trash2 /> Mettre à la corbeille
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      {renaming && (
        <Popover open onOpenChange={(o) => !o && setRenaming(false)}>
          <PopoverContent
            className="w-72 p-1.5"
            anchor={() => document.querySelector(`[data-page-id="${pageId}"]`)}
            side="bottom"
            align="start"
          >
            <input
              autoFocus
              defaultValue={page?.title ?? ""}
              placeholder="Sans titre"
              className="h-7 w-full rounded border border-input bg-muted px-2 text-sm outline-none"
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === "Escape") {
                  if (e.key === "Enter") m.update.mutate({ id: pageId, patch: { title: e.currentTarget.value } });
                  setRenaming(false);
                }
              }}
              onBlur={(e) => {
                m.update.mutate({ id: pageId, patch: { title: e.currentTarget.value } });
                setRenaming(false);
              }}
            />
          </PopoverContent>
        </Popover>
      )}
    </>
  );
}
