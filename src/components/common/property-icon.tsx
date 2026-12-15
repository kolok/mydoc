import {
  AtSign,
  Calendar,
  CheckSquare,
  CircleDot,
  Clock,
  Hash,
  Link2,
  List,
  ArrowUpRight,
  Loader,
  Text,
  Type,
  User,
  type LucideIcon,
} from "lucide-react";
import type { PropertyType } from "@/lib/database-engine";

export const PROPERTY_META: Record<PropertyType, { label: string; icon: LucideIcon }> = {
  title: { label: "Title", icon: Type },
  text: { label: "Text", icon: Text },
  number: { label: "Number", icon: Hash },
  select: { label: "Select", icon: CircleDot },
  multi_select: { label: "Multi-select", icon: List },
  status: { label: "Status", icon: Loader },
  date: { label: "Date", icon: Calendar },
  checkbox: { label: "Checkbox", icon: CheckSquare },
  url: { label: "URL", icon: Link2 },
  email: { label: "E-mail", icon: AtSign },
  person: { label: "Person", icon: User },
  relation: { label: "Relation", icon: ArrowUpRight },
  created_time: { label: "Created time", icon: Clock },
  last_edited_time: { label: "Last edited time", icon: Clock },
};

export function PropertyIcon({ type, className }: { type: PropertyType; className?: string }) {
  const Icon = PROPERTY_META[type].icon;
  return <Icon className={className ?? "size-3.5 shrink-0 text-faint"} strokeWidth={1.8} />;
}
