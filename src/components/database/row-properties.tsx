"use client";
import { closestCenter, DndContext, PointerSensor, useSensor, useSensors, type DragEndEvent } from "@dnd-kit/core";
import { SortableContext, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { Copy, Eye, EyeOff, GripVertical, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { MenuButton, MenuLabel, MenuSeparator } from "@/components/common/menu-item";
import { PropertyIcon } from "@/components/common/property-icon";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useDatabaseMutations, useDatabaseQuery, type DatabaseData } from "@/hooks/use-database";
import { dropTarget, toggleHidden, type PropertyDef, type Row } from "@/lib/database-engine";
import { cn } from "@/lib/utils";
import { PropertyCell } from "./cells";
import { DeletePropertyDialog, NewPropertyPanel, PropertyEditor } from "./property-menu";
import { VIEW_META } from "./view-meta";

type Mutations = ReturnType<typeof useDatabaseMutations>;

/** Property panel at the top of a page that is a database row. */
export function RowProperties({ rowId, databaseId }: { rowId: string; databaseId: string }) {
  const { data } = useDatabaseQuery(databaseId);
  const m = useDatabaseMutations(databaseId);
  const [addOpen, setAddOpen] = useState(false);
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 4 } }));
  const row = data?.rows.find((r) => r.id === rowId);
  if (!data || !row) return null;
  const props = data.properties.filter((p) => p.type !== "title");

  const onDragEnd = (e: DragEndEvent) => {
    if (!e.over) return;
    const target = dropTarget(
      props.map((p) => p.id),
      String(e.active.id),
      String(e.over.id),
    );
    if (target) m.reorderProperty.mutate({ id: String(e.active.id), ...target });
  };

  return (
    <div className="mb-4 border-b pb-3" data-testid="row-properties">
      <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
        <SortableContext items={props.map((p) => p.id)} strategy={verticalListSortingStrategy}>
          {props.map((p) => (
            <RowProperty key={p.id} prop={p} row={row} data={data} mutations={m} databaseId={databaseId} />
          ))}
        </SortableContext>
      </DndContext>
      {data.canEdit && (
        <Popover open={addOpen} onOpenChange={setAddOpen}>
          <PopoverTrigger
            render={
              <button
                type="button"
                data-testid="row-add-property"
                className="mt-1 flex h-[30px] items-center gap-1.5 rounded px-1.5 text-sm text-faint ui-hover"
              />
            }
          >
            <Plus className="size-4" /> Add property
          </PopoverTrigger>
          <PopoverContent align="start" className="w-60 gap-0 p-1" data-testid="add-property-menu">
            <NewPropertyPanel
              onCreate={(v) => {
                m.createProperty.mutate(v);
                setAddOpen(false);
              }}
            />
          </PopoverContent>
        </Popover>
      )}
    </div>
  );
}

function RowProperty({
  prop,
  row,
  data,
  mutations: m,
  databaseId,
}: {
  prop: PropertyDef;
  row: Row;
  data: DatabaseData;
  mutations: Mutations;
  databaseId: string;
}) {
  const { setNodeRef, transform, transition, isDragging, attributes, listeners } = useSortable({
    id: prop.id,
    disabled: !data.canEdit,
  });
  return (
    <div
      ref={setNodeRef}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      className={cn(
        "group/prop relative flex min-h-[34px] items-start gap-1",
        isDragging && "z-10 rounded bg-background opacity-80 shadow",
      )}
      data-testid="row-property"
      data-property-id={prop.id}
    >
      {data.canEdit && (
        <button
          type="button"
          {...attributes}
          {...listeners}
          aria-label={`Move property ${prop.name}`}
          data-testid="row-property-handle"
          className="absolute top-[9px] -left-5 cursor-grab rounded text-faint opacity-0 group-hover/prop:opacity-100 hover:bg-hover"
        >
          <GripVertical className="size-4" />
        </button>
      )}
      <RowPropertyMenu prop={prop} data={data} mutations={m} databaseId={databaseId} />
      <div className="min-w-0 flex-1">
        <PropertyCell
          variant="panel"
          prop={prop}
          row={row}
          data={data}
          canEdit={data.canEdit}
          onChange={(value) => m.setCell.mutate({ rowId: row.id, propertyId: prop.id, value })}
          onConfigChange={(options) => m.editProperty.mutate({ id: prop.id, config: { ...prop.config, options } })}
        />
      </div>
    </div>
  );
}

/** Property name button + its menu: edit settings, visibility in views, duplicate, delete. */
function RowPropertyMenu({
  prop,
  data,
  mutations: m,
  databaseId,
}: {
  prop: PropertyDef;
  data: DatabaseData;
  mutations: Mutations;
  databaseId: string;
}) {
  const [open, setOpen] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const label = (
    <>
      <PropertyIcon type={prop.type} className="size-4 shrink-0" />
      <span className="truncate">{prop.name}</span>
    </>
  );
  const labelClass =
    "flex h-[34px] w-[160px] shrink-0 items-center gap-1.5 rounded px-1.5 text-left text-sm text-muted-foreground";

  if (!data.canEdit) return <div className={labelClass}>{label}</div>;
  return (
    <>
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger
          render={<button type="button" className={cn(labelClass, "ui-hover")} data-testid="row-property-name" />}
        >
          {label}
        </PopoverTrigger>
        <PopoverContent align="start" className="w-64 gap-0 p-1" data-testid="row-property-menu">
          <PropertyEditor prop={prop} databaseId={databaseId} mutations={m} canEdit>
            <MenuSeparator />
            <MenuLabel>Visible in views</MenuLabel>
            {data.views.map((v) => {
              const hidden = v.config.hiddenProperties?.includes(prop.id) ?? false;
              const Icon = VIEW_META[v.type].icon;
              return (
                <MenuButton
                  key={v.id}
                  icon={<Icon className="size-4" />}
                  data-testid="property-view-visibility"
                  data-hidden={hidden}
                  aria-label={`${hidden ? "Show" : "Hide"} in view ${v.name}`}
                  onClick={() =>
                    m.editView.mutate({
                      id: v.id,
                      config: { hiddenProperties: toggleHidden(v.config.hiddenProperties, prop.id) },
                    })
                  }
                  right={hidden ? <EyeOff className="size-3.5 text-faint" /> : <Eye className="size-3.5" />}
                >
                  {v.name}
                </MenuButton>
              );
            })}
            {!prop.config.systemKey && (
              <>
                <MenuSeparator />
                <MenuButton
                  icon={<Copy className="size-4" />}
                  data-testid="duplicate-property"
                  onClick={() => {
                    m.copyProperty.mutate(prop.id);
                    setOpen(false);
                  }}
                >
                  Duplicate property
                </MenuButton>
                <MenuButton
                  danger
                  icon={<Trash2 className="size-4" />}
                  data-testid="delete-property"
                  onClick={() => {
                    setOpen(false);
                    setConfirmDelete(true);
                  }}
                >
                  Delete property
                </MenuButton>
              </>
            )}
          </PropertyEditor>
        </PopoverContent>
      </Popover>
      <DeletePropertyDialog
        prop={prop}
        open={confirmDelete}
        onOpenChange={setConfirmDelete}
        onConfirm={() => m.removeProperty.mutate(prop.id)}
      />
    </>
  );
}
