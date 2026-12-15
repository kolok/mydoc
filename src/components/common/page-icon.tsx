import { FileText, Table2 } from "lucide-react";
import { cn } from "@/lib/utils";

export function PageIcon({
  icon,
  kind = "page",
  className,
  size = 18,
}: {
  icon?: string | null;
  kind?: "page" | "database" | string;
  className?: string;
  size?: number;
}) {
  if (icon) {
    return (
      <span
        className={cn("inline-flex shrink-0 items-center justify-center leading-none", className)}
        style={{ fontSize: size * 0.95, width: size, height: size }}
      >
        {icon}
      </span>
    );
  }
  const Icon = kind === "database" ? Table2 : FileText;
  return (
    <Icon className={cn("shrink-0 text-faint", className)} style={{ width: size, height: size }} strokeWidth={1.6} />
  );
}

export function pageTitle(title: string | null | undefined) {
  return title?.trim() ? title : "Sans titre";
}
