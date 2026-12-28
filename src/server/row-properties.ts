import "server-only";
import { sql } from "drizzle-orm";
import { page } from "@/lib/db/schema";
import type { PropertyValue } from "@/lib/database-engine";

/**
 * SQL expression that changes only the given keys of `page.properties`, so that
 * concurrent edits of other properties on the same row are not overwritten.
 */
export function patchProperties(values: Record<string, PropertyValue>) {
  return sql`${page.properties} || ${JSON.stringify(values)}::jsonb`;
}
