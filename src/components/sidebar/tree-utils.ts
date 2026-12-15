import type { SidebarPage } from "@/server/actions/pages";

export type DropPosition = "before" | "after" | "inside";

export function buildChildrenMap(pages: SidebarPage[]) {
  const map = new Map<string | null, SidebarPage[]>();
  for (const p of pages) {
    const key = p.parentId ?? null;
    if (!map.has(key)) map.set(key, []);
    map.get(key)!.push(p);
  }
  for (const list of map.values())
    list.sort((a, b) => (a.position < b.position ? -1 : a.position > b.position ? 1 : 0));
  return map;
}

export function isDescendant(pages: SidebarPage[], ancestorId: string, nodeId: string): boolean {
  const byId = new Map(pages.map((p) => [p.id, p]));
  let cur = byId.get(nodeId);
  while (cur) {
    if (cur.id === ancestorId) return true;
    cur = cur.parentId ? byId.get(cur.parentId) : undefined;
  }
  return false;
}

export function ancestorIds(pages: SidebarPage[], id: string): string[] {
  const byId = new Map(pages.map((p) => [p.id, p]));
  const out: string[] = [];
  let cur = byId.get(id);
  while (cur?.parentId) {
    out.push(cur.parentId);
    cur = byId.get(cur.parentId);
  }
  return out;
}

/** Zone de dépôt selon la position verticale du pointeur dans la ligne cible. */
export function dropPositionFor(
  pointerY: number,
  rect: { top: number; height: number },
  allowInside: boolean,
): DropPosition {
  const ratio = (pointerY - rect.top) / rect.height;
  if (!allowInside) return ratio < 0.5 ? "before" : "after";
  if (ratio < 0.25) return "before";
  if (ratio > 0.75) return "after";
  return "inside";
}
