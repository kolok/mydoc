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
  title: { label: "Titre", icon: Type },
  text: { label: "Texte", icon: Text },
  number: { label: "Nombre", icon: Hash },
  select: { label: "Sélection", icon: CircleDot },
  multi_select: { label: "Sélection multiple", icon: List },
  status: { label: "Statut", icon: Loader },
  date: { label: "Date", icon: Calendar },
  checkbox: { label: "Case à cocher", icon: CheckSquare },
  url: { label: "URL", icon: Link2 },
  email: { label: "E-mail", icon: AtSign },
  person: { label: "Personne", icon: User },
  relation: { label: "Relation", icon: ArrowUpRight },
  created_time: { label: "Date de création", icon: Clock },
  last_edited_time: { label: "Dernière modification", icon: Clock },
};

export function PropertyIcon({ type, className }: { type: PropertyType; className?: string }) {
  const Icon = PROPERTY_META[type].icon;
  return <Icon className={className ?? "size-3.5 shrink-0 text-faint"} strokeWidth={1.8} />;
}
