import { cn } from "@/lib/utils";

/** Item de menu « à la Notion » utilisé dans les popovers custom. */
export function MenuButton({
  icon,
  children,
  className,
  danger,
  right,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  icon?: React.ReactNode;
  danger?: boolean;
  right?: React.ReactNode;
}) {
  return (
    <button
      type="button"
      className={cn(
        "flex h-7 w-full items-center gap-2 rounded-md px-2 text-left text-sm notion-hover disabled:opacity-50",
        danger && "hover:text-destructive",
        className,
      )}
      {...props}
    >
      {icon && <span className="flex size-4 items-center justify-center text-muted-foreground">{icon}</span>}
      <span className="flex-1 truncate">{children}</span>
      {right}
    </button>
  );
}

export function MenuSeparator() {
  return <div className="-mx-1 my-1 h-px bg-border" />;
}

export function MenuLabel({ children }: { children: React.ReactNode }) {
  return <div className="px-2 pt-1.5 pb-1 text-xs font-medium text-muted-foreground">{children}</div>;
}
