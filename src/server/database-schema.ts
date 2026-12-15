import "server-only";
import { nanoid } from "nanoid";
import { db } from "@/lib/db";
import { databaseProperty, databaseView } from "@/lib/db/schema";
import { positionsAfter } from "@/lib/ordering";

/** Schéma initial d'une nouvelle base : « Nom » (titre), « Étiquettes », et une vue tableau. */
export async function createDatabaseSchema(databaseId: string) {
  const [p1, p2] = positionsAfter(null, 2);
  await db.insert(databaseProperty).values([
    { databaseId, name: "Nom", type: "title", config: {}, position: p1 },
    {
      databaseId,
      name: "Étiquettes",
      type: "multi_select",
      config: { options: [] },
      position: p2,
    },
  ]);
  await db.insert(databaseView).values({
    databaseId,
    name: "Tableau",
    type: "table",
    config: { filters: [], sorts: [] },
    position: positionsAfter(null, 1)[0],
  });
}

export const newOptionId = () => nanoid(8);
