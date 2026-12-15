"use client";
import { useDraggable, useDroppable } from "@dnd-kit/core";
import { ChevronRight, MoreHorizontal, Plus } from "lucide-react";
import Link from "next/link";
import { PageIcon, pageTitle } from "@/components/common/page-icon";
import { useShell } from "@/components/shell/shell-context";
import { usePageMutations } from "@/hooks/queries";
import { cn } from "@/lib/utils";
import type { SidebarPage } from "@/server/actions/pages";
import { PageActionsMenu } from "./page-actions-menu";
import type { DropTarget } from "./page-tree";

interface Props {
  page: SidebarPage;
  depth: number;
  childrenMap: Map<string | null, SidebarPage[]>;
  expanded: Set<string>;
  onToggle: (id: string) => void;
  activePageId?: string;
  drop?: DropTarget | null;
  canEdit: boolean;
  draggable?: boolean;
}

export function TreeItem(props: Props) {
  const { page, depth, childrenMap, expanded, onToggle, activePageId, drop, canEdit, draggable } = props;
  const { workspaceId } = useShell();
  const { create } = usePageMutations(workspaceId);
  const kids = childrenMap.get(page.id) ?? [];
  const isOpen = expanded.has(page.id);
  const isActive = activePageId === page.id;
  const drag = useDraggable({ id: page.id, disabled: !draggable || !canEdit });
  const dropZone = useDroppable({ id: page.id, disabled: !draggable });
  const dropHere = drop?.id === page.id ? drop.position : null;

  return (
    <div>
      <div
        ref={(el) => {
          drag.setNodeRef(el);
          dropZone.setNodeRef(el);
        }}
        {...drag.attributes}
        {...drag.listeners}
        data-testid="tree-item"
        data-page-id={page.id}
        className={cn(
          "group/item relative flex h-[30px] items-center rounded-md pr-1 text-sm",
          isActive ? "bg-sidebar-accent font-medium text-sidebar-accent-foreground" : "notion-hover",
          drag.isDragging && "opacity-40",
          dropHere === "inside" && "bg-primary/15 ring-1 ring-primary/40",
        )}
        style={{ paddingLeft: 4 + depth * 12 }}
      >
        {dropHere === "before" && <div className="absolute -top-px right-1 left-2 h-0.5 rounded bg-primary" />}
        {dropHere === "after" && <div className="absolute right-1 -bottom-px left-2 h-0.5 rounded bg-primary" />}
        <button
          type="button"
          aria-label={isOpen ? "Replier" : "Déplier"}
          onClick={(e) => {
            e.preventDefault();
            onToggle(page.id);
          }}
          onPointerDown={(e) => e.stopPropagation()}
          className="relative flex size-6 shrink-0 items-center justify-center rounded hover:bg-hover"
        >
          <span className="group-hover/item:invisible">
            <PageIcon icon={page.icon} kind={page.kind} size={17} />
          </span>
          <ChevronRight
            className={cn(
              "invisible absolute size-4 text-muted-foreground transition-transform group-hover/item:visible",
              isOpen && "rotate-90",
            )}
          />
        </button>
        <Link
          href={`/${workspaceId}/${page.id}`}
          className="ml-1 min-w-0 flex-1 truncate"
          draggable={false}
          data-testid="tree-item-link"
        >
          {pageTitle(page.title)}
        </Link>
        {canEdit && (
          <div className="flex items-center opacity-0 group-hover/item:opacity-100 has-[[aria-expanded=true]]:opacity-100">
            <PageActionsMenu
              pageId={page.id}
              trigger={
                <button
                  type="button"
                  aria-label="Actions"
                  onPointerDown={(e) => e.stopPropagation()}
                  className="flex size-6 items-center justify-center rounded hover:bg-hover"
                >
                  <MoreHorizontal className="size-4 text-muted-foreground" />
                </button>
              }
            />
            {page.kind !== "database" && (
              <button
                type="button"
                aria-label="Ajouter une sous-page"
                data-testid="tree-item-add"
                onPointerDown={(e) => e.stopPropagation()}
                onClick={() => {
                  if (!isOpen) onToggle(page.id);
                  create.mutate({ workspaceId, parentId: page.id });
                }}
                className="flex size-6 items-center justify-center rounded hover:bg-hover"
              >
                <Plus className="size-4 text-muted-foreground" />
              </button>
            )}
          </div>
        )}
      </div>
      {isOpen && (
        <div>
          {kids.length === 0 && page.kind !== "database" && (
            <div
              className="flex h-[30px] items-center text-sm text-faint"
              style={{ paddingLeft: 4 + (depth + 1) * 12 + 28 }}
            >
              Aucune page à l&apos;intérieur
            </div>
          )}
          {kids.map((c) => (
            <TreeItem key={c.id} {...props} page={c} depth={depth + 1} />
          ))}
        </div>
      )}
    </div>
  );
}
