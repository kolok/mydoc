import type { OptionColor } from "@/lib/database-engine";
import { cn } from "@/lib/utils";

export function OptionPill({
  name,
  color,
  className,
  children,
}: {
  name: string;
  color: OptionColor;
  className?: string;
  children?: React.ReactNode;
}) {
  return (
    <span className={cn("opt", `opt-${color}`, className)} title={name}>
      <span className="truncate">{name}</span>
      {children}
    </span>
  );
}

export const COLOR_LABELS: Record<OptionColor, string> = {
  default: "Par défaut",
  gray: "Gris",
  brown: "Marron",
  orange: "Orange",
  yellow: "Jaune",
  green: "Vert",
  blue: "Bleu",
  purple: "Violet",
  pink: "Rose",
  red: "Rouge",
};
