"use client";
import { ArrowDown, ArrowUp, ChevronLeft, ChevronRight, EyeOff, Filter, Trash2 } from "lucide-react";
import { nanoid } from "nanoid";
import { useState } from "react";
import { MenuButton, MenuLabel, MenuSeparator } from "@/components/common/menu-item";
import { PROPERTY_META, PropertyIcon } from "@/components/common/property-icon";
import { useShell } from "@/components/shell/shell-context";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useSidebar } from "@/hooks/queries";
import { OPERATORS_BY_TYPE, PROPERTY_TYPES, type PropertyDef, type PropertyType } from "@/lib/database-engine";
import { pageTitle } from "@/components/common/page-icon";
import { useDb } from "./context";

export const CREATABLE_TYPES = PROPERTY_TYPES.filter((t) => t !== "title");

export function PropertyMenu({ prop, trigger }: { prop: PropertyDef; trigger: React.ReactElement }) {
  const { mutations, view, updateConfig, canEdit, data, databaseId } = useDb();
  const { workspaceId } = useShell();
  const { data: sidebar } = useSidebar(workspaceId);
  const [open, setOpen] = useState(false);
  const [panel, setPanel] = useState<"main" | "type">("main");
  const close = () => {
    setOpen(false);
    setPanel("main");
  };
  const setType = (type: PropertyType) => {
    mutations.editProperty.mutate({ id: prop.id, type });
    setPanel("main");
  };
  const databases = (sidebar?.pages ?? []).filter((p) => p.kind === "database");

  return (
    <Popover open={open} onOpenChange={(o) => (o ? setOpen(true) : close())}>
      <PopoverTrigger render={trigger} />
      <PopoverContent align="start" className="w-64 gap-0 p-1" data-testid="property-menu">
        {panel === "main" && (
          <>
            {canEdit && (
              <input
                key={prop.name}
                defaultValue={prop.name}
                aria-label="Nom de la propriété"
                className="m-1 h-7 rounded border border-input bg-muted px-2 text-sm outline-none"
                onBlur={(e) =>
                  e.target.value.trim() &&
                  e.target.value !== prop.name &&
                  mutations.editProperty.mutate({ id: prop.id, name: e.target.value.trim() })
                }
                onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
              />
            )}
            {canEdit && prop.type !== "title" && (
              <MenuButton
                icon={<PropertyIcon type={prop.type} />}
                right={
                  <span className="flex items-center gap-1 text-xs text-muted-foreground">
                    {PROPERTY_META[prop.type].label}
                    <ChevronRight className="size-3.5" />
                  </span>
                }
                onClick={() => setPanel("type")}
              >
                Type
              </MenuButton>
            )}
            {canEdit && prop.type === "number" && (
              <div className="flex items-center gap-2 px-2 py-1 text-sm">
                <span className="flex-1">Format</span>
                <select
                  value={prop.config.numberFormat ?? "number"}
                  onChange={(e) =>
                    mutations.editProperty.mutate({
                      id: prop.id,
                      config: { ...prop.config, numberFormat: e.target.value as "number" },
                    })
                  }
                  className="h-7 rounded border border-input bg-background px-1 text-sm"
                >
                  <option value="number">Nombre</option>
                  <option value="percent">Pourcentage</option>
                  <option value="euro">Euro</option>
                  <option value="dollar">Dollar</option>
                </select>
              </div>
            )}
            {canEdit && prop.type === "relation" && (
              <div className="flex items-center gap-2 px-2 py-1 text-sm">
                <span className="shrink-0">Base liée</span>
                <select
                  value={prop.config.relationDatabaseId ?? ""}
                  onChange={(e) =>
                    mutations.editProperty.mutate({
                      id: prop.id,
                      config: { ...prop.config, relationDatabaseId: e.target.value || undefined },
                    })
                  }
                  className="h-7 min-w-0 flex-1 rounded border border-input bg-background px-1 text-sm"
                >
                  <option value="">Choisir…</option>
                  {databases.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.id === databaseId ? `${pageTitle(d.title)} (cette base)` : pageTitle(d.title)}
                    </option>
                  ))}
                </select>
              </div>
            )}
            <MenuSeparator />
            <MenuButton
              icon={<ArrowUp className="size-4" />}
              onClick={() => {
                updateConfig({ sorts: [{ propertyId: prop.id, direction: "asc" }] });
                close();
              }}
            >
              Tri croissant
            </MenuButton>
            <MenuButton
              icon={<ArrowDown className="size-4" />}
              onClick={() => {
                updateConfig({ sorts: [{ propertyId: prop.id, direction: "desc" }] });
                close();
              }}
            >
              Tri décroissant
            </MenuButton>
            <MenuButton
              icon={<Filter className="size-4" />}
              onClick={() => {
                updateConfig({
                  filters: [
                    ...(view.config.filters ?? []),
                    { id: nanoid(6), propertyId: prop.id, operator: OPERATORS_BY_TYPE[prop.type][0], value: null },
                  ],
                });
                close();
              }}
            >
              Filtrer
            </MenuButton>
            {prop.type !== "title" && (
              <MenuButton
                icon={<EyeOff className="size-4" />}
                onClick={() => {
                  updateConfig({ hiddenProperties: [...(view.config.hiddenProperties ?? []), prop.id] });
                  close();
                }}
              >
                Masquer dans la vue
              </MenuButton>
            )}
            {canEdit && prop.type !== "title" && (
              <>
                <MenuSeparator />
                <MenuButton
                  danger
                  icon={<Trash2 className="size-4" />}
                  data-testid="delete-property"
                  onClick={() => {
                    mutations.removeProperty.mutate(prop.id);
                    close();
                  }}
                >
                  Supprimer la propriété
                </MenuButton>
              </>
            )}
            <div className="px-2 pt-1 pb-0.5 text-[11px] text-faint">{data.rows.length} lignes</div>
          </>
        )}
        {panel === "type" && (
          <>
            <MenuButton icon={<ChevronLeft className="size-4" />} onClick={() => setPanel("main")}>
              Type de propriété
            </MenuButton>
            <MenuSeparator />
            <TypeList current={prop.type} onSelect={setType} />
          </>
        )}
      </PopoverContent>
    </Popover>
  );
}

export function TypeList({ current, onSelect }: { current?: PropertyType; onSelect: (t: PropertyType) => void }) {
  return (
    <div className="max-h-80 overflow-y-auto">
      <MenuLabel>Types</MenuLabel>
      {CREATABLE_TYPES.map((t) => (
        <MenuButton
          key={t}
          icon={<PropertyIcon type={t} />}
          onClick={() => onSelect(t)}
          right={current === t ? <span>✓</span> : undefined}
          data-testid={`type-${t}`}
        >
          {PROPERTY_META[t].label}
        </MenuButton>
      ))}
    </div>
  );
}

/** Bouton « + » pour ajouter une propriété (choix du type puis nom par défaut). */
export function AddPropertyButton({ trigger }: { trigger: React.ReactElement }) {
  const { mutations } = useDb();
  const [open, setOpen] = useState(false);
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger render={trigger} />
      <PopoverContent align="start" className="w-60 gap-0 p-1" data-testid="add-property-menu">
        <TypeList
          onSelect={(type) => {
            mutations.createProperty.mutate({ name: PROPERTY_META[type].label, type });
            setOpen(false);
          }}
        />
      </PopoverContent>
    </Popover>
  );
}
