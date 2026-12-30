"use client";
import { Flag } from "lucide-react";
import type { ComponentType, ReactElement } from "react";
import type { DatabaseData } from "@/hooks/use-database";
import { addSprintDatabases, addSprintPage } from "./sprint/actions";
import { SprintBanner } from "./sprint/components/sprint-banner";
import { SprintStateCell } from "./sprint/components/sprint-state-cell";
import { KEYS } from "./sprint/keys";
import type { FeatureCellProps } from "./types";

/** Interface elements of each feature, by feature key. */
export interface FeatureUI {
  /** Displayed above the databases of the feature, while it is enabled. */
  DatabaseBanner?: ComponentType<{ data: DatabaseData }>;
  /** Editable cells of its read-only properties, by `systemKey`. They write through the feature's own actions. */
  cells?: Record<string, ComponentType<FeatureCellProps>>;
  /** Commands of the editor's `/` menu. `create` returns the databases to embed in the page. */
  slashItems?: {
    title: string;
    subtext: string;
    aliases: string[];
    icon: ReactElement;
    create: (pageId: string) => Promise<string[]>;
  }[];
  /** Button of the marketplace card that creates one more page. `create` returns the page to open. */
  addPage?: { label: string; create: (workspaceId: string) => Promise<string> };
}

export const featureUI: Record<string, FeatureUI> = {
  sprint: {
    DatabaseBanner: SprintBanner,
    cells: { [KEYS.sprintState]: SprintStateCell },
    slashItems: [
      {
        title: "Sprint board",
        subtext: "Tasks and sprints, with their own current sprint",
        aliases: ["sprint", "sprints", "tasks", "scrum", "agile"],
        icon: <Flag size={18} />,
        create: addSprintDatabases,
      },
    ],
    addPage: { label: "Add another board", create: addSprintPage },
  },
};
