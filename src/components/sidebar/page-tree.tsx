"use client";
import {
  DndContext,
  DragOverlay,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragMoveEvent,
  type DragStartEvent,
} from "@dnd-kit/core";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { PageIcon, pageTitle } from "@/components/common/page-icon";
import { useShell } from "@/components/shell/shell-context";
import { usePageMutations, type SidebarData } from "@/hooks/queries";
import { ancestorIds, buildChildrenMap, dropPositionFor, isDescendant, type DropPosition } from "./tree-utils";
import { TreeItem } from "./tree-item";

const EXPANDED_KEY = "mydoc:expanded";

export function useExpanded() {
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  useEffect(() => {
    try {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setExpanded(new Set(JSON.parse(localStorage.getItem(EXPANDED_KEY) ?? "[]")));
    } catch {}
  }, []);
  const update = useCallback((fn: (s: Set<string>) => Set<string>) => {
    setExpanded((prev) => {
      const next = fn(new Set(prev));
      localStorage.setItem(EXPANDED_KEY, JSON.stringify([...next]));
      return next;
    });
  }, []);
  return [expanded, update] as const;
}

export interface DropTarget {
  id: string;
  position: DropPosition;
}

export function PageTree({ data, canEdit }: { data: SidebarData; canEdit: boolean }) {
  const { workspaceId } = useShell();
  const params = useParams<{ pageId?: string }>();
  const activePageId = params.pageId;
  const { move } = usePageMutations(workspaceId);
  const children = useMemo(() => buildChildrenMap(data.pages), [data.pages]);
  const [expanded, setExpanded] = useExpanded();
  const [dragId, setDragId] = useState<string | null>(null);
  const [drop, setDrop] = useState<DropTarget | null>(null);
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 5 } }));

  // Déplie automatiquement les ancêtres de la page ouverte.
  useEffect(() => {
    if (!activePageId) return;
    const anc = ancestorIds(data.pages, activePageId);
    if (anc.some((a) => !expanded.has(a))) setExpanded((s) => (anc.forEach((a) => s.add(a)), s));
  }, [activePageId, data.pages, expanded, setExpanded]);

  const toggle = useCallback(
    (id: string) => setExpanded((s) => (s.has(id) ? s.delete(id) : s.add(id), s)),
    [setExpanded],
  );

  const onDragStart = (e: DragStartEvent) => setDragId(String(e.active.id));
  const onDragMove = (e: DragMoveEvent) => {
    const over = e.over;
    if (!over || over.id === e.active.id) return setDrop(null);
    const overId = String(over.id);
    if (isDescendant(data.pages, String(e.active.id), overId)) return setDrop(null);
    const pointerY = (e.activatorEvent as PointerEvent).clientY + e.delta.y;
    const overPage = data.pages.find((p) => p.id === overId);
    setDrop({ id: overId, position: dropPositionFor(pointerY, over.rect, overPage?.kind !== "database") });
  };
  const onDragEnd = (e: DragEndEvent) => {
    const id = String(e.active.id);
    const target = drop;
    setDragId(null);
    setDrop(null);
    if (!target || target.id === id) return;
    const over = data.pages.find((p) => p.id === target.id);
    if (!over) return;
    if (target.position === "inside") {
      setExpanded((s) => s.add(over.id));
      move.mutate({ id, target: { parentId: over.id } });
    } else {
      move.mutate({
        id,
        target: {
          parentId: over.parentId,
          ...(target.position === "before" ? { beforeId: over.id } : { afterId: over.id }),
        },
      });
    }
  };

  const dragged = dragId ? data.pages.find((p) => p.id === dragId) : null;
  const roots = children.get(null) ?? [];

  return (
    <DndContext
      sensors={sensors}
      onDragStart={onDragStart}
      onDragMove={onDragMove}
      onDragEnd={onDragEnd}
      onDragCancel={() => {
        setDragId(null);
        setDrop(null);
      }}
    >
      <div data-testid="page-tree">
        {roots.length === 0 && <div className="px-2 py-1 text-xs text-faint">Aucune page</div>}
        {roots.map((p) => (
          <TreeItem
            key={p.id}
            page={p}
            depth={0}
            childrenMap={children}
            expanded={expanded}
            onToggle={toggle}
            activePageId={activePageId}
            drop={drop}
            canEdit={canEdit}
            draggable
          />
        ))}
      </div>
      <DragOverlay dropAnimation={null}>
        {dragged && (
          <div className="flex h-7 w-56 items-center gap-2 rounded-md bg-popover px-2 text-sm opacity-90 shadow-lg ring-1 ring-foreground/10">
            <PageIcon icon={dragged.icon} kind={dragged.kind} size={16} />
            <span className="truncate">{pageTitle(dragged.title)}</span>
          </div>
        )}
      </DragOverlay>
    </DndContext>
  );
}
