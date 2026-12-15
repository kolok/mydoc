import { CalendarDays, Columns3, LayoutGrid, List, Table2, type LucideIcon } from "lucide-react";
import type { ViewType } from "@/lib/database-engine";

export const VIEW_META: Record<ViewType, { label: string; icon: LucideIcon }> = {
  table: { label: "Tableau", icon: Table2 },
  board: { label: "Tableau Kanban", icon: Columns3 },
  list: { label: "Liste", icon: List },
  gallery: { label: "Galerie", icon: LayoutGrid },
  calendar: { label: "Calendrier", icon: CalendarDays },
};
