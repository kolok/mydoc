import "server-only";
import { and, desc, eq, isNull } from "drizzle-orm";
import { defaultStatusOptions } from "@/lib/database-engine";
import { databaseProperty, databaseView, page } from "@/lib/db/schema";
import { positionAfter, positionsAfter } from "@/lib/ordering";
import type { Feature } from "../types";

/** Smallest possible feature: one database with a managed status. Shown when `MARKETPLACE_EXAMPLE=true`. */
export const example: Feature = {
  manifest: {
    key: "example",
    name: "Example checklist",
    description: "A sample feature to try the marketplace: a checklist with a protected status.",
    icon: "🧪",
    includes: ["Checklist database"],
  },

  async install(tx, { workspaceId, userId }) {
    const [last] = await tx
      .select({ position: page.position })
      .from(page)
      .where(and(eq(page.workspaceId, workspaceId), isNull(page.parentId)))
      .orderBy(desc(page.position))
      .limit(1);
    const [database] = await tx
      .insert(page)
      .values({
        workspaceId,
        kind: "database",
        title: "Example checklist",
        icon: "🧪",
        position: positionAfter(last?.position),
        createdBy: userId,
        lastEditedBy: userId,
      })
      .returning();
    const [name, status] = positionsAfter(null, 2);
    await tx.insert(databaseProperty).values([
      { databaseId: database.id, name: "Name", type: "title", config: {}, position: name },
      {
        databaseId: database.id,
        name: "Status",
        type: "status",
        config: { systemKey: "example.status", options: defaultStatusOptions() },
        position: status,
      },
    ]);
    await tx
      .insert(databaseView)
      .values({ databaseId: database.id, name: "Table", type: "table", config: {}, position: positionAfter(null) });
    return database.id;
  },
};
