"use client";
import { Check } from "lucide-react";
import { useState } from "react";
import { OptionPill } from "@/components/common/option-pill";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import type { FeatureCellProps } from "../../types";
import { STATE } from "../keys";
import { useSetSprintState } from "../use-sprint";
import { ChangeSprintDialog } from "./change-sprint-dialog";

/** Editable state of a sprint. « Current » goes through the dialog, since it also moves tasks. */
export function SprintStateCell({ prop, row, data, className, children }: FeatureCellProps) {
  const [open, setOpen] = useState(false);
  const [starting, setStarting] = useState(false);
  const change = useSetSprintState(data.database.id);
  const value = String(row.properties[prop.id] ?? STATE.planned);

  const choose = (id: string) => {
    setOpen(false);
    if (id === value) return;
    if (id === STATE.current) setStarting(true);
    else if (id === STATE.planned || id === STATE.closed)
      change.mutate({ sprintId: row.id, state: id, expected: value });
  };

  return (
    <>
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger nativeButton={false} render={<div className={className} data-testid={`cell-${prop.type}`} />}>
          {children}
        </PopoverTrigger>
        <PopoverContent align="start" className="w-44 gap-0 p-1" data-testid="sprint-state-menu">
          {prop.config.options?.map((o) => (
            <button
              key={o.id}
              type="button"
              aria-pressed={o.id === value}
              onClick={() => choose(o.id)}
              className="ui-hover flex h-7 w-full items-center justify-between rounded px-2 text-sm"
            >
              <OptionPill name={o.name} color={o.color} />
              {o.id === value && <Check className="size-4" />}
            </button>
          ))}
        </PopoverContent>
      </Popover>
      <ChangeSprintDialog
        open={starting}
        sprints={data}
        state={prop}
        initialId={row.id}
        onClose={() => setStarting(false)}
      />
    </>
  );
}
