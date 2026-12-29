"use server";
import { eq, sql } from "drizzle-orm";
import { z } from "zod";
import { db, type Tx } from "@/lib/db";
import { workspace } from "@/lib/db/schema";
import { roleAllows } from "@/lib/permissions";
import { features } from "@/marketplace/registry.server";
import { ForbiddenError, requireWorkspace } from "../dal";
import { findFeature, findInstalled } from "../features";

/** Marketplace catalog, with the state of each feature in the workspace. */
export async function listFeatures(workspaceId: string) {
  const { role } = await requireWorkspace(z.uuid().parse(workspaceId));
  const [ws] = await db.select({ features: workspace.features }).from(workspace).where(eq(workspace.id, workspaceId));
  return {
    canManage: roleAllows(role, "admin"),
    canEdit: roleAllows(role, "edit"),
    features: await Promise.all(
      features.map(async ({ manifest }) => {
        const enabled = ws.features[manifest.key] === true;
        return { ...manifest, enabled, page: enabled ? await findInstalled(db, workspaceId, manifest.key) : null };
      }),
    ),
  };
}

/** Sets the flag of a feature in the transaction that holds the lock on the workspace. */
async function setEnabled(tx: Tx, workspaceId: string, key: string, enabled: boolean) {
  await tx
    .update(workspace)
    .set({ features: sql`${workspace.features} || ${JSON.stringify({ [key]: enabled })}::jsonb` })
    .where(eq(workspace.id, workspaceId));
}

/** Enables a feature. Its pages are created the first time only; later on, the existing ones are found again. */
export async function enableFeature(workspaceId: string, key: string) {
  const { user } = await requireWorkspace(z.uuid().parse(workspaceId), "admin");
  const feature = findFeature(z.string().parse(key));
  if (!feature) throw new ForbiddenError("Unknown feature");
  return db.transaction(async (tx) => {
    // Locks the workspace, so that a double click does not install the feature twice.
    await tx.select({ id: workspace.id }).from(workspace).where(eq(workspace.id, workspaceId)).for("update");
    const installed = (await findInstalled(tx, workspaceId, key)) ?? {
      id: await feature.install(tx, { workspaceId, userId: user.id }),
      archived: false,
    };
    await setEnabled(tx, workspaceId, key, true);
    return installed;
  });
}

/** Disables a feature. Its pages and their content are kept. */
export async function disableFeature(workspaceId: string, key: string) {
  await requireWorkspace(z.uuid().parse(workspaceId), "admin");
  if (!findFeature(z.string().parse(key))) throw new ForbiddenError("Unknown feature");
  await db.transaction((tx) => setEnabled(tx, workspaceId, key, false));
}
