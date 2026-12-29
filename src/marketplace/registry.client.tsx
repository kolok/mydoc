"use client";
import { Flag } from "lucide-react";
import type { ComponentType, ReactElement } from "react";
import type { DatabaseData } from "@/hooks/use-database";
import { addSprintDatabases, addSprintPage } from "./sprint/actions";
import { SprintBanner } from "./sprint/components/sprint-banner";

/** Interface elements of each feature, by feature key. */
export interface FeatureUI {
  /** Displayed above the databases of the feature, while it is enabled. */
  DatabaseBanner?: ComponentType<{ data: DatabaseData }>;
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
