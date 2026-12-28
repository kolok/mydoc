"use client";
import { CircleCheck, GripVertical, MoreHorizontal, Trash2, X } from "lucide-react";
import { nanoid } from "nanoid";
import { useState } from "react";
import { COLOR_LABELS, OptionPill } from "@/components/common/option-pill";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { OPTION_COLORS, type OptionColor, type PropertyDef, type SelectOption } from "@/lib/database-engine";
import { cn } from "@/lib/utils";

/** Option picker (select / multi-select / status) with option create and edit. */
export function OptionPicker({
  prop,
  value,
  onChange,
  onConfigChange,
  canEdit,
}: {
  prop: PropertyDef;
  value: string[];
  onChange: (ids: string[]) => void;
  onConfigChange: (options: SelectOption[]) => void;
  canEdit: boolean;
}) {
  const [q, setQ] = useState("");
  const options = prop.config.options ?? [];
  const multi = prop.type === "multi_select";
  const filtered = options.filter((o) => o.name.toLowerCase().includes(q.toLowerCase()));
  const exact = options.find((o) => o.name.toLowerCase() === q.trim().toLowerCase());

  const toggle = (id: string) => {
    if (multi) onChange(value.includes(id) ? value.filter((v) => v !== id) : [...value, id]);
    else onChange(value[0] === id ? [] : [id]);
  };

  const create = () => {
    const name = q.trim();
    if (!name || exact) return;
    const opt: SelectOption = {
      id: nanoid(8),
      name,
      color: OPTION_COLORS[1 + Math.floor(Math.random() * (OPTION_COLORS.length - 1))],
    };
    onConfigChange([...options, opt]);
    onChange(multi ? [...value, opt.id] : [opt.id]);
    setQ("");
  };

  return (
    <div className="-m-2.5 w-[280px]" data-testid="option-picker">
      <div className="flex flex-wrap items-center gap-1 border-b bg-muted/60 p-2">
        {value.map((id) => {
          const o = options.find((x) => x.id === id);
          if (!o) return null;
          return (
            <OptionPill key={id} name={o.name} color={o.color}>
              <button type="button" className="ml-1 opacity-60 hover:opacity-100" onClick={() => toggle(id)}>
                <X className="size-3" />
              </button>
            </OptionPill>
          );
        })}
        <input
          autoFocus
          value={q}
          onChange={(e) => setQ(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              if (exact) toggle(exact.id);
              else if (canEdit) create();
            }
            if (e.key === "Backspace" && !q && value.length) toggle(value[value.length - 1]);
          }}
          placeholder={value.length ? "" : "Search or create an option"}
          className="min-w-[60px] flex-1 bg-transparent text-sm outline-none"
          data-testid="option-input"
        />
      </div>
      <div className="max-h-[280px] overflow-y-auto p-1">
        <div className="px-2 py-1 text-xs text-muted-foreground">Select an option{canEdit ? " or create one" : ""}</div>
        {filtered.map((o) => (
          <div
            key={o.id}
            className={cn(
              "group flex h-7 cursor-pointer items-center gap-1 rounded px-1 ui-hover",
              value.includes(o.id) && "bg-hover",
            )}
            onClick={() => toggle(o.id)}
            data-testid="option-item"
          >
            <GripVertical className="size-3.5 text-faint" />
            <OptionPill name={o.name} color={o.color} className="max-w-[180px]" />
            <span className="flex-1" />
            {canEdit && (
              <OptionEditor
                option={o}
                canBeDone={prop.type === "status"}
                onChange={(n) => onConfigChange(options.map((x) => (x.id === o.id ? n : x)))}
                onDelete={() => {
                  onConfigChange(options.filter((x) => x.id !== o.id));
                  if (value.includes(o.id)) onChange(value.filter((v) => v !== o.id));
                }}
              />
            )}
          </div>
        ))}
        {canEdit && q.trim() && !exact && (
          <button
            type="button"
            onClick={create}
            className="flex h-7 w-full items-center gap-2 rounded px-2 text-sm ui-hover"
            data-testid="option-create"
          >
            Create <OptionPill name={q.trim()} color="default" />
          </button>
        )}
      </div>
    </div>
  );
}

export function OptionEditor({
  option,
  canBeDone = false,
  onChange,
  onDelete,
}: {
  option: SelectOption;
  /** Shows the « counts as done » setting (status properties). */
  canBeDone?: boolean;
  onChange: (o: SelectOption) => void;
  onDelete: () => void;
}) {
  return (
    <Popover>
      <PopoverTrigger
        render={
          <button
            type="button"
            onClick={(e) => e.stopPropagation()}
            aria-label={`Edit option ${option.name}`}
            data-testid="option-edit"
            className="flex size-5 items-center justify-center rounded opacity-0 group-hover:opacity-100 hover:bg-hover"
          />
        }
      >
        <MoreHorizontal className="size-3.5" />
      </PopoverTrigger>
      <PopoverContent side="right" align="start" className="w-52 gap-1 p-1" onClick={(e) => e.stopPropagation()}>
        <input
          defaultValue={option.name}
          onBlur={(e) =>
            e.target.value.trim() &&
            e.target.value !== option.name &&
            onChange({ ...option, name: e.target.value.trim() })
          }
          onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
          aria-label="Option name"
          data-testid="option-name-input"
          className="m-1 h-7 rounded border border-input bg-muted px-2 text-sm outline-none"
        />
        <button
          type="button"
          onClick={onDelete}
          data-testid="option-delete"
          className="flex h-7 items-center gap-2 rounded px-2 text-sm ui-hover"
        >
          <Trash2 className="size-4 text-muted-foreground" /> Delete
        </button>
        {canBeDone && (
          <button
            type="button"
            role="menuitemcheckbox"
            aria-checked={Boolean(option.done)}
            onClick={() => onChange({ ...option, done: !option.done })}
            data-testid="option-done"
            className="flex h-7 items-center gap-2 rounded px-2 text-sm ui-hover"
          >
            <CircleCheck className="size-4 text-muted-foreground" />
            <span className="flex-1 text-left">Counts as done</span>
            {option.done && <span>✓</span>}
          </button>
        )}
        <div className="px-2 pt-1 text-xs text-muted-foreground">Colors</div>
        {OPTION_COLORS.map((c: OptionColor) => (
          <button
            key={c}
            type="button"
            onClick={() => onChange({ ...option, color: c })}
            className="flex h-7 items-center gap-2 rounded px-2 text-sm ui-hover"
          >
            <span className={cn("size-4 rounded border border-foreground/10", `opt-${c}`)} />
            <span className="flex-1 text-left">{COLOR_LABELS[c]}</span>
            {option.color === c && <span>✓</span>}
          </button>
        ))}
      </PopoverContent>
    </Popover>
  );
}
