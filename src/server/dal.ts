import "server-only";
import { and, eq } from "drizzle-orm";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { page, workspace, workspaceMember, type WorkspaceRole } from "@/lib/db/schema";
import { roleAllows, type Access } from "@/lib/permissions";

export class ForbiddenError extends Error {
  constructor(message = "Access denied") {
    super(message);
  }
}

/** Current session (memoized for the request lifetime). */
export const getSession = cache(async () => {
  return auth.api.getSession({ headers: await headers() });
});

export async function requireUser() {
  const session = await getSession();
  if (!session) redirect("/login");
  return session.user;
}

export const getRole = cache(async (userId: string, workspaceId: string): Promise<WorkspaceRole | null> => {
  const [m] = await db
    .select({ role: workspaceMember.role })
    .from(workspaceMember)
    .where(and(eq(workspaceMember.userId, userId), eq(workspaceMember.workspaceId, workspaceId)));
  return m?.role ?? null;
});

export async function requireWorkspace(workspaceId: string, access: Access = "read") {
  const user = await requireUser();
  const role = await getRole(user.id, workspaceId);
  if (!roleAllows(role, access)) throw new ForbiddenError();
  return { user, role: role! };
}

/** For the actions of a marketplace feature: the workspace must have enabled it. */
export async function requireFeature(workspaceId: string, key: string, access: Access = "read") {
  const res = await requireWorkspace(workspaceId, access);
  const [ws] = await db.select({ features: workspace.features }).from(workspace).where(eq(workspace.id, workspaceId));
  if (ws?.features[key] !== true) throw new ForbiddenError("This feature is not enabled in the workspace");
  return res;
}

export async function requirePage(pageId: string, access: Access = "read") {
  const user = await requireUser();
  const [p] = await db.select().from(page).where(eq(page.id, pageId));
  if (!p) throw new ForbiddenError("Page not found");
  const role = await getRole(user.id, p.workspaceId);
  if (!roleAllows(role, access)) throw new ForbiddenError();
  return { user, page: p, role: role! };
}
