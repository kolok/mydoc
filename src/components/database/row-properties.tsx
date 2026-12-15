"use client";
import { Plus } from "lucide-react";
import { useState } from "react";
import { PROPERTY_META, PropertyIcon } from "@/components/common/property-icon";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useDatabaseMutations, useDatabaseQuery } from "@/hooks/use-database";
import { PropertyCell } from "./cells";
import { TypeList } from "./property-menu";

/** Panneau des propriétés affiché en haut d'une page qui est une ligne de base de données. */
export function RowProperties({ rowId, databaseId }: { rowId: string; databaseId: string }) {
  const { data } = useDatabaseQuery(databaseId);
  const m = useDatabaseMutations(databaseId);
  const [addOpen, setAddOpen] = useState(false);
  const row = data?.rows.find((r) => r.id === rowId);
  if (!data || !row) return null;
  const props = data.properties.filter((p) => p.type !== "title");

  return (
    <div className="mb-4 border-b pb-3" data-testid="row-properties">
      {props.map((p) => (
        <div key={p.id} className="flex min-h-[34px] items-start gap-1" data-testid="row-property">
          <div className="flex h-[34px] w-[160px] shrink-0 items-center gap-1.5 rounded px-1.5 text-sm text-muted-foreground">
            <PropertyIcon type={p.type} className="size-4 shrink-0" />
            <span className="truncate">{p.name}</span>
          </div>
          <div className="min-w-0 flex-1">
            <PropertyCell
              variant="panel"
              prop={p}
              row={row}
              data={data}
              canEdit={data.canEdit}
              onChange={(value) => m.setCell.mutate({ rowId, propertyId: p.id, value })}
              onConfigChange={(options) => m.editProperty.mutate({ id: p.id, config: { ...p.config, options } })}
            />
          </div>
        </div>
      ))}
      {data.canEdit && (
        <Popover open={addOpen} onOpenChange={setAddOpen}>
          <PopoverTrigger
            render={
              <button
                type="button"
                className="mt-1 flex h-[30px] items-center gap-1.5 rounded px-1.5 text-sm text-faint notion-hover"
              />
            }
          >
            <Plus className="size-4" /> Ajouter une propriété
          </PopoverTrigger>
          <PopoverContent align="start" className="w-60 gap-0 p-1">
            <TypeList
              onSelect={(type) => {
                m.createProperty.mutate({ name: PROPERTY_META[type].label, type });
                setAddOpen(false);
              }}
            />
          </PopoverContent>
        </Popover>
      )}
    </div>
  );
}
