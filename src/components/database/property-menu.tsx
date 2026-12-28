"use client";
import { closestCenter, DndContext, PointerSensor, useSensor, useSensors, type DragEndEvent } from "@dnd-kit/core";
import { SortableContext, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import {
  ArrowDown,
  ArrowUp,
  ChevronLeft,
  ChevronRight,
  Copy,
  EyeOff,
  Filter,
  GripVertical,
  Plus,
  Trash2,
} from "lucide-react";
import { nanoid } from "nanoid";
import { useState } from "react";
import { MenuButton, MenuLabel, MenuSeparator } from "@/components/common/menu-item";
import { OptionPill } from "@/components/common/option-pill";
import { pageTitle } from "@/components/common/page-icon";
import { PROPERTY_META, PropertyIcon } from "@/components/common/property-icon";
import { useShell } from "@/components/shell/shell-context";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useSidebar } from "@/hooks/queries";
import type { useDatabaseMutations } from "@/hooks/use-database";
import {
  applyDrop,
  dropTarget,
  OPERATORS_BY_TYPE,
  OPTION_COLORS,
  PROPERTY_TYPES,
  toggleHidden,
  type PropertyDef,
  type PropertyType,
  type SelectOption,
} from "@/lib/database-engine";
import { cn } from "@/lib/utils";
import { useDb } from "./context";
import { OptionEditor } from "./option-picker";

export const CREATABLE_TYPES = PROPERTY_TYPES.filter((t) => t !== "title");
const OPTION_TYPES: PropertyType[] = ["select", "multi_select", "status"];

type Mutations = ReturnType<typeof useDatabaseMutations>;

/**
 * Property settings shared by the table header menu and the page property panel:
 * name, type, number format, linked database and select options. `children` are
 * extra actions rendered below the settings.
 */
export function PropertyEditor({
  prop,
  databaseId,
  mutations,
  canEdit,
  children,
}: {
  prop: PropertyDef;
  databaseId: string;
  mutations: Mutations;
  canEdit: boolean;
  children?: React.ReactNode;
}) {
  const { workspaceId } = useShell();
  const { data: sidebar } = useSidebar(workspaceId);
  const managed = Boolean(prop.config.systemKey);
  const [panel, setPanel] = useState<"main" | "type">("main");
  const databases = (sidebar?.pages ?? []).filter((p) => p.kind === "database");
  const edit = (patch: Omit<Parameters<Mutations["editProperty"]["mutate"]>[0], "id">) =>
    mutations.editProperty.mutate({ id: prop.id, ...patch });

  if (panel === "type")
    return (
      <>
        <MenuButton icon={<ChevronLeft className="size-4" />} onClick={() => setPanel("main")}>
          Property type
        </MenuButton>
        <MenuSeparator />
        <TypeList
          current={prop.type}
          onSelect={(type) => {
            if (type !== prop.type) edit({ type });
            setPanel("main");
          }}
        />
      </>
    );

  return (
    <>
      {canEdit && (
        <input
          key={prop.name}
          defaultValue={prop.name}
          aria-label="Property name"
          data-testid="property-name-input"
          className="m-1 h-7 rounded border border-input bg-muted px-2 text-sm outline-none"
          onBlur={(e) => {
            const name = e.target.value.trim();
            if (name && name !== prop.name) edit({ name });
          }}
          onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
        />
      )}
      {canEdit && managed && (
        <div className="px-2 py-1 text-xs text-muted-foreground" data-testid="property-managed">
          Managed by a feature: it can be renamed, not deleted.
        </div>
      )}
      {canEdit && prop.type !== "title" && !managed && (
        <MenuButton
          icon={<PropertyIcon type={prop.type} />}
          data-testid="property-type"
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
          <span className="flex-1">Number format</span>
          <select
            value={prop.config.numberFormat ?? "number"}
            onChange={(e) => edit({ config: { ...prop.config, numberFormat: e.target.value as "number" } })}
            className="h-7 rounded border border-input bg-background px-1 text-sm"
            data-testid="number-format"
          >
            <option value="number">Number</option>
            <option value="percent">Percent</option>
            <option value="euro">Euro</option>
            <option value="dollar">Dollar</option>
          </select>
        </div>
      )}
      {canEdit && prop.type === "relation" && !managed && (
        <div className="flex items-center gap-2 px-2 py-1 text-sm">
          <span className="shrink-0">Linked database</span>
          <select
            value={prop.config.relationDatabaseId ?? ""}
            onChange={(e) => edit({ config: { ...prop.config, relationDatabaseId: e.target.value || undefined } })}
            className="h-7 min-w-0 flex-1 rounded border border-input bg-background px-1 text-sm"
          >
            <option value="">Choose…</option>
            {databases.map((d) => (
              <option key={d.id} value={d.id}>
                {d.id === databaseId ? `${pageTitle(d.title)} (this database)` : pageTitle(d.title)}
              </option>
            ))}
          </select>
        </div>
      )}
      {canEdit && !prop.readOnly && OPTION_TYPES.includes(prop.type) && (
        <OptionsEditor
          options={prop.config.options ?? []}
          canBeDone={prop.type === "status"}
          onChange={(options) => edit({ config: { ...prop.config, options } })}
        />
      )}
      {children}
    </>
  );
}

/** Editable, reorderable list of select / multi-select / status options. */
function OptionsEditor({
  options,
  canBeDone,
  onChange,
}: {
  options: SelectOption[];
  canBeDone: boolean;
  onChange: (options: SelectOption[]) => void;
}) {
  const [name, setName] = useState("");
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 4 } }));
  const add = () => {
    const n = name.trim();
    if (!n || options.some((o) => o.name.toLowerCase() === n.toLowerCase())) return;
    const color = OPTION_COLORS[1 + Math.floor(Math.random() * (OPTION_COLORS.length - 1))];
    onChange([...options, { id: nanoid(8), name: n, color }]);
    setName("");
  };
  const onDragEnd = (e: DragEndEvent) => {
    if (!e.over) return;
    const target = dropTarget(
      options.map((o) => o.id),
      String(e.active.id),
      String(e.over.id),
    );
    if (target) onChange(applyDrop(options, String(e.active.id), target));
  };

  return (
    <div data-testid="options-editor">
      <MenuSeparator />
      <MenuLabel>Options</MenuLabel>
      <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
        <SortableContext items={options.map((o) => o.id)} strategy={verticalListSortingStrategy}>
          <div className="max-h-56 overflow-y-auto">
            {options.map((o) => (
              <SortableOption
                key={o.id}
                option={o}
                canBeDone={canBeDone}
                onChange={(n) => onChange(options.map((x) => (x.id === o.id ? n : x)))}
                onDelete={() => onChange(options.filter((x) => x.id !== o.id))}
              />
            ))}
          </div>
        </SortableContext>
      </DndContext>
      <div className="flex items-center gap-1 px-1 py-0.5">
        <Plus className="size-4 shrink-0 text-muted-foreground" />
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              add();
            }
          }}
          placeholder="Add an option"
          aria-label="Add an option"
          data-testid="option-add-input"
          className="h-7 min-w-0 flex-1 bg-transparent text-sm outline-none"
        />
      </div>
    </div>
  );
}

function SortableOption({
  option,
  canBeDone,
  onChange,
  onDelete,
}: {
  option: SelectOption;
  canBeDone: boolean;
  onChange: (o: SelectOption) => void;
  onDelete: () => void;
}) {
  const { setNodeRef, transform, transition, isDragging, attributes, listeners } = useSortable({ id: option.id });
  return (
    <div
      ref={setNodeRef}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      className={cn("group flex h-7 items-center gap-1 rounded px-1 ui-hover", isDragging && "z-10 bg-hover")}
      data-testid="options-editor-item"
    >
      <button
        type="button"
        {...attributes}
        {...listeners}
        aria-label={`Move option ${option.name}`}
        data-testid="option-drag-handle"
        className="cursor-grab text-faint"
      >
        <GripVertical className="size-3.5" />
      </button>
      <OptionPill name={option.name} color={option.color} className="max-w-[170px]" />
      <span className="flex-1" />
      <OptionEditor option={option} canBeDone={canBeDone} onChange={onChange} onDelete={onDelete} />
    </div>
  );
}

/** Confirmation modal before deleting a property. */
export function DeletePropertyDialog({
  prop,
  open,
  onOpenChange,
  onConfirm,
}: {
  prop: PropertyDef;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onConfirm: () => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent showCloseButton={false} data-testid="delete-property-dialog">
        <DialogHeader>
          <DialogTitle>Delete the property “{prop.name}”?</DialogTitle>
          <DialogDescription>Its values will be removed from every page of this database.</DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            variant="destructive"
            data-testid="confirm-delete-property"
            onClick={() => {
              onConfirm();
              onOpenChange(false);
            }}
          >
            Delete
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/** Column header menu of a database view. */
export function PropertyMenu({ prop, trigger }: { prop: PropertyDef; trigger: React.ReactElement }) {
  const { mutations, view, updateConfig, canEdit, data, databaseId } = useDb();
  const [open, setOpen] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const close = () => setOpen(false);

  return (
    <>
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger render={trigger} />
        <PopoverContent align="start" className="w-64 gap-0 p-1" data-testid="property-menu">
          <PropertyEditor prop={prop} databaseId={databaseId} mutations={mutations} canEdit={canEdit}>
            <MenuSeparator />
            <MenuButton
              icon={<ArrowUp className="size-4" />}
              onClick={() => {
                updateConfig({ sorts: [{ propertyId: prop.id, direction: "asc" }] });
                close();
              }}
            >
              Sort ascending
            </MenuButton>
            <MenuButton
              icon={<ArrowDown className="size-4" />}
              onClick={() => {
                updateConfig({ sorts: [{ propertyId: prop.id, direction: "desc" }] });
                close();
              }}
            >
              Sort descending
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
              Filter
            </MenuButton>
            {prop.type !== "title" && (
              <MenuButton
                icon={<EyeOff className="size-4" />}
                onClick={() => {
                  updateConfig({ hiddenProperties: toggleHidden(view.config.hiddenProperties, prop.id) });
                  close();
                }}
              >
                Hide in view
              </MenuButton>
            )}
            {canEdit && prop.type !== "title" && !prop.config.systemKey && (
              <>
                <MenuSeparator />
                <MenuButton
                  icon={<Copy className="size-4" />}
                  data-testid="duplicate-property"
                  onClick={() => {
                    mutations.copyProperty.mutate(prop.id);
                    close();
                  }}
                >
                  Duplicate property
                </MenuButton>
                <MenuButton
                  danger
                  icon={<Trash2 className="size-4" />}
                  data-testid="delete-property"
                  onClick={() => {
                    close();
                    setConfirmDelete(true);
                  }}
                >
                  Delete property
                </MenuButton>
              </>
            )}
            <div className="px-2 pt-1 pb-0.5 text-[11px] text-faint">{data.rows.length} rows</div>
          </PropertyEditor>
        </PopoverContent>
      </Popover>
      <DeletePropertyDialog
        prop={prop}
        open={confirmDelete}
        onOpenChange={setConfirmDelete}
        onConfirm={() => mutations.removeProperty.mutate(prop.id)}
      />
    </>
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

/** Name field + type list to create a property; an empty name falls back to the type label. */
export function NewPropertyPanel({ onCreate }: { onCreate: (v: { name: string; type: PropertyType }) => void }) {
  const [name, setName] = useState("");
  return (
    <>
      <input
        autoFocus
        value={name}
        onChange={(e) => setName(e.target.value)}
        placeholder="Property name"
        aria-label="New property name"
        data-testid="new-property-name"
        className="m-1 h-7 rounded border border-input bg-muted px-2 text-sm outline-none"
      />
      <TypeList onSelect={(type) => onCreate({ name: name.trim().slice(0, 200) || PROPERTY_META[type].label, type })} />
    </>
  );
}

/** « + » button to add a property (name, then type). */
export function AddPropertyButton({ trigger }: { trigger: React.ReactElement }) {
  const { mutations } = useDb();
  const [open, setOpen] = useState(false);
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger render={trigger} />
      <PopoverContent align="start" className="w-60 gap-0 p-1" data-testid="add-property-menu">
        <NewPropertyPanel
          onCreate={(v) => {
            mutations.createProperty.mutate(v);
            setOpen(false);
          }}
        />
      </PopoverContent>
    </Popover>
  );
}
