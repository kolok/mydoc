"use client";
import { useParams } from "next/navigation";
import { useMemo } from "react";
import type { SidebarData } from "@/hooks/queries";
import { buildChildrenMap } from "./tree-utils";
import { useExpanded } from "./page-tree";
import { TreeItem } from "./tree-item";

export function FavoritesSection({ data }: { data: SidebarData }) {
  const params = useParams<{ pageId?: string }>();
  const children = useMemo(() => buildChildrenMap(data.pages), [data.pages]);
  const [expanded, setExpanded] = useExpanded();
  const favPages = data.favorites.map((id) => data.pages.find((p) => p.id === id)).filter((p) => p !== undefined);
  if (favPages.length === 0) return null;
  return (
    <div className="mt-1" data-testid="favorites">
      <div className="flex h-7 items-center px-2 text-xs font-medium text-muted-foreground">Favorites</div>
      {favPages.map((p) => (
        <TreeItem
          key={p.id}
          page={p}
          depth={0}
          childrenMap={children}
          expanded={expanded}
          onToggle={(id) => setExpanded((s) => (s.has(id) ? s.delete(id) : s.add(id), s))}
          activePageId={params.pageId}
          canEdit={data.role !== "viewer"}
        />
      ))}
    </div>
  );
}
