"use client";
import { Check } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { OptionPill } from "@/components/common/option-pill";
import { pageTitle } from "@/components/common/page-icon";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type { DatabaseData } from "@/hooks/use-database";
import type { PropertyDef } from "@/lib/database-engine";
import { STATE } from "../keys";
import { describeChange } from "../messages";
import { useSetCurrentSprint, useSprintPreview } from "../use-sprint";

interface Props {
  sprints: DatabaseData;
  state: PropertyDef;
  /** Sprint selected when the dialog opens. By default, the first one that is not closed. */
  initialId?: string;
  onClose: () => void;
}

export function ChangeSprintDialog({ open, ...props }: Props & { open: boolean }) {
  return (
    <Dialog open={open} onOpenChange={(o) => !o && props.onClose()}>
      <DialogContent showCloseButton={false} data-testid="change-sprint-dialog">
        <Content {...props} />
      </DialogContent>
    </Dialog>
  );
}

function Content({ sprints, state, initialId, onClose }: Props) {
  const { data: preview, error } = useSprintPreview(sprints.database.id);
  const change = useSetCurrentSprint(sprints.database.id);
  const stateOf = (r: DatabaseData["rows"][number]) => String(r.properties[state.id] ?? STATE.planned);
  const others = sprints.rows.filter((r) => stateOf(r) !== STATE.current && r.id !== preview?.currentId);
  const candidates = [
    ...others.filter((r) => stateOf(r) !== STATE.closed),
    ...others.filter((r) => stateOf(r) === STATE.closed),
  ];
  const [chosenId, setChosenId] = useState(initialId);
  const next = candidates.find((r) => r.id === chosenId) ?? candidates.find((r) => stateOf(r) !== STATE.closed);

  return (
    <>
      <DialogHeader>
        <DialogTitle>Change the current sprint</DialogTitle>
        <DialogDescription>
          {candidates.length
            ? "Choose the sprint that becomes the current one."
            : "Create another sprint in the Sprints database first."}
        </DialogDescription>
      </DialogHeader>
      {candidates.length > 0 && (
        <div role="radiogroup" aria-label="Sprint" className="-mx-1 max-h-64 overflow-y-auto">
          {candidates.map((r) => {
            const option = state.config.options?.find((o) => o.id === stateOf(r));
            return (
              <button
                key={r.id}
                type="button"
                role="radio"
                aria-checked={r.id === next?.id}
                onClick={() => setChosenId(r.id)}
                data-testid="sprint-choice"
                className="ui-hover flex h-8 w-full items-center gap-2 rounded px-2 text-sm"
              >
                <span className="flex-1 truncate text-left">{pageTitle(r.title)}</span>
                {option && <OptionPill name={option.name} color={option.color} />}
                <Check className={r.id === next?.id ? "size-4" : "size-4 opacity-0"} />
              </button>
            );
          })}
        </div>
      )}
      {next && (
        <p className="text-sm" data-testid="sprint-preview" aria-live="polite">
          {error
            ? "Could not check the tasks of the current sprint."
            : preview
              ? describeChange(
                  preview,
                  // From the preview: the list may not have the sprint that someone else just started.
                  preview.currentTitle === null ? undefined : pageTitle(preview.currentTitle),
                  pageTitle(next.title),
                )
              : "Checking tasks…"}
        </p>
      )}
      <DialogFooter>
        <Button variant="outline" onClick={onClose}>
          Cancel
        </Button>
        <Button
          disabled={!next || !preview || change.isPending}
          data-testid="confirm-sprint"
          onClick={() =>
            next &&
            preview &&
            change.mutate(
              { nextId: next.id, currentId: preview.currentId },
              {
                onSuccess: () => {
                  toast(`${pageTitle(next.title)} is now the current sprint`);
                  onClose();
                },
              },
            )
          }
        >
          Set as current
        </Button>
      </DialogFooter>
    </>
  );
}
