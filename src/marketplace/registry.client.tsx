"use client";
import type { ComponentType } from "react";
import type { DatabaseData } from "@/hooks/use-database";
import { SprintBanner } from "./sprint/components/sprint-banner";

/** Interface elements of each feature, by feature key. */
export interface FeatureUI {
  /** Displayed above the databases of the feature, while it is enabled. */
  DatabaseBanner?: ComponentType<{ data: DatabaseData }>;
}

export const featureUI: Record<string, FeatureUI> = {
  sprint: { DatabaseBanner: SprintBanner },
};
