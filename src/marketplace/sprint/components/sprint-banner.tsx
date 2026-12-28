"use client";
import { Flag } from "lucide-react";
import Link from "next/link";
import { pageTitle } from "@/components/common/page-icon";
import { useDatabaseQuery, type DatabaseData } from "@/hooks/use-database";
import { KEYS, STATE } from "../keys";

/** Shown above both databases: the current sprint. */
export function SprintBanner({ data }: { data: DatabaseData }) {
  const link = data.properties.find((p) => p.config.systemKey === KEYS.taskSprint);
  const { data: sprints } = useDatabaseQuery(link?.config.relationDatabaseId ?? data.database.id);
  if (!sprints) return null;
  const state = sprints.properties.find((p) => p.config.systemKey === KEYS.sprintState);
  const current = state && sprints.rows.find((r) => r.properties[state.id] === STATE.current);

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
    </div>
  );
}
