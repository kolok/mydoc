"use client";
import { Flag } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { pageTitle } from "@/components/common/page-icon";
import { useDatabaseQuery, type DatabaseData } from "@/hooks/use-database";
import { KEYS, STATE } from "../keys";
import { ChangeSprintDialog } from "./change-sprint-dialog";

/** Shown above both databases: the current sprint, and the button to change it. */
export function SprintBanner({ data }: { data: DatabaseData }) {
  const link = data.properties.find((p) => p.config.systemKey === KEYS.taskSprint);
  const { data: sprints } = useDatabaseQuery(link?.config.relationDatabaseId ?? data.database.id);
  const [changing, setChanging] = useState(false);
  if (!sprints) return null;
  const state = sprints.properties.find((p) => p.config.systemKey === KEYS.sprintState);
  if (!state) return null;
  const current = sprints.rows.find((r) => r.properties[state.id] === STATE.current);

  return (
    <div
      className="mb-1 flex min-h-8 items-center gap-2 rounded-md bg-muted px-2.5 text-sm"
      data-testid="sprint-banner"
    >
      <Flag className="size-4 shrink-0 text-muted-foreground" />
      {current ? (
        <>
          <span className="text-muted-foreground">Current sprint</span>
          <Link
            href={`/${data.database.workspaceId}/${current.id}`}
            className="truncate font-medium text-foreground! no-underline! hover:underline!"
          >
            {pageTitle(current.title)}
          </Link>
        </>
      ) : (
        <span className="text-muted-foreground">No current sprint</span>
      )}
      {sprints.canEdit && (
        <>
          <button
            type="button"
            onClick={() => setChanging(true)}
            data-testid="change-sprint"
            className="ui-hover ml-auto shrink-0 rounded px-2 py-0.5 text-sm"
          >
            Change sprint
          </button>
          <ChangeSprintDialog open={changing} sprints={sprints} state={state} onClose={() => setChanging(false)} />
        </>
      )}
    </div>
  );
}
