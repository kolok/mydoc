import { CalendarDays, Columns3, LayoutGrid, List, Table2, type LucideIcon } from "lucide-react";
import type { ViewType } from "@/lib/database-engine";

export const VIEW_META: Record<ViewType, { label: string; icon: LucideIcon }> = {
  table: { label: "Table", icon: Table2 },
  board: { label: "Kanban board", icon: Columns3 },
  list: { label: "List", icon: List },
  gallery: { label: "Gallery", icon: LayoutGrid },
  calendar: { label: "Calendar", icon: CalendarDays },
};
