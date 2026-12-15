import "server-only";
import { nanoid } from "nanoid";
import { db } from "@/lib/db";
import { databaseProperty, databaseView } from "@/lib/db/schema";
import { positionsAfter } from "@/lib/ordering";

/** Default schema for a new database: « Name » (title), « Tags », and a table view. */
export async function createDatabaseSchema(databaseId: string) {
  const [p1, p2] = positionsAfter(null, 2);
  await db.insert(databaseProperty).values([
    { databaseId, name: "Name", type: "title", config: {}, position: p1 },
    {
      databaseId,
      name: "Tags",
      type: "multi_select",
      config: { options: [] },
      position: p2,
    },
  ]);
  await db.insert(databaseView).values({
    databaseId,
    name: "Table",
    type: "table",
    config: { filters: [], sorts: [] },
    position: positionsAfter(null, 1)[0],
  });
}

export const newOptionId = () => nanoid(8);
