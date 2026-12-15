"use client";
import { Copy, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { MenuButton, MenuLabel, MenuSeparator } from "@/components/common/menu-item";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { VIEW_TYPES } from "@/lib/database-engine";
import { cn } from "@/lib/utils";
import { useDb } from "./context";
import { VIEW_META } from "./view-meta";

export function ViewTabs({ activeId, onSelect }: { activeId: string; onSelect: (id: string) => void }) {
  const { data, mutations, canEdit } = useDb();
  const [addOpen, setAddOpen] = useState(false);

  return (
    <div className="flex min-w-0 flex-1 items-center gap-0.5 overflow-x-auto" data-testid="view-tabs">
      {data.views.map((v) => {
        const Icon = VIEW_META[v.type].icon;
        const active = v.id === activeId;
        return (
          <div
            key={v.id}
            className={cn(
              "relative flex h-10 items-center",
              active && "after:absolute after:inset-x-1 after:bottom-0 after:h-0.5 after:bg-foreground",
            )}
          >
            {active && canEdit ? (
              <Popover>
                <PopoverTrigger
                  render={
                    <button
                      type="button"
                      className="flex h-7 items-center gap-1.5 rounded-md px-2 text-sm font-medium whitespace-nowrap notion-hover"
                      data-testid="view-tab"
                    />
                  }
                >
                  <Icon className="size-4" /> {v.name}
                </PopoverTrigger>
                <PopoverContent align="start" className="w-60 gap-0 p-1">
                  <input
                    key={v.name}
                    defaultValue={v.name}
                    aria-label="Nom de la vue"
                    className="m-1 h-7 rounded border border-input bg-muted px-2 text-sm outline-none"
                    onBlur={(e) =>
                      e.target.value.trim() &&
                      e.target.value !== v.name &&
                      mutations.editView.mutate({ id: v.id, name: e.target.value.trim() })
                    }
                    onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
                  />
                  <MenuSeparator />
                  <MenuButton
                    icon={<Copy className="size-4" />}
                    onClick={() => mutations.createView.mutate({ name: `${v.name} (copie)`, type: v.type })}
                  >
                    Dupliquer la vue
                  </MenuButton>
                  <MenuButton
                    danger
                    disabled={data.views.length <= 1}
                    icon={<Trash2 className="size-4" />}
                    onClick={() => {
                      mutations.removeView.mutate(v.id);
                      onSelect(data.views.find((x) => x.id !== v.id)!.id);
                    }}
                  >
                    Supprimer la vue
                  </MenuButton>
                </PopoverContent>
              </Popover>
            ) : (
              <button
                type="button"
                onClick={() => onSelect(v.id)}
                data-testid="view-tab"
                className={cn(
                  "flex h-7 items-center gap-1.5 rounded-md px-2 text-sm whitespace-nowrap notion-hover",
                  active ? "font-medium" : "text-muted-foreground",
                )}
              >
                <Icon className="size-4" /> {v.name}
              </button>
            )}
          </div>
        );
      })}
      {canEdit && (
        <Popover open={addOpen} onOpenChange={setAddOpen}>
          <PopoverTrigger
            render={
              <button
                type="button"
                aria-label="Ajouter une vue"
                data-testid="add-view"
                className="flex size-7 shrink-0 items-center justify-center rounded-md text-muted-foreground notion-hover"
              />
            }
          >
            <Plus className="size-4" />
          </PopoverTrigger>
          <PopoverContent align="start" className="w-56 gap-0 p-1">
            <MenuLabel>Ajouter une vue</MenuLabel>
            {VIEW_TYPES.map((t) => {
              const Icon = VIEW_META[t].icon;
              return (
                <MenuButton
                  key={t}
                  icon={<Icon className="size-4" />}
                  data-testid={`add-view-${t}`}
                  onClick={() => {
                    mutations.createView.mutate(
                      { name: VIEW_META[t].label, type: t },
                      { onSuccess: (view) => onSelect(view.id) },
                    );
                    setAddOpen(false);
                  }}
                >
                  {VIEW_META[t].label}
                </MenuButton>
              );
            })}
          </PopoverContent>
        </Popover>
      )}
    </div>
  );
}
