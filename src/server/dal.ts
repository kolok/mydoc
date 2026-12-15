import "server-only";
import { and, eq } from "drizzle-orm";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { page, workspaceMember, type WorkspaceRole } from "@/lib/db/schema";
import { roleAllows, type Access } from "@/lib/permissions";

export class ForbiddenError extends Error {
  constructor(message = "Accès refusé") {
    super(message);
  }
}

/** Session courante (mémoïsée pour la durée d'une requête). */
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

export async function requirePage(pageId: string, access: Access = "read") {
  const user = await requireUser();
  const [p] = await db.select().from(page).where(eq(page.id, pageId));
  if (!p) throw new ForbiddenError("Page introuvable");
  const role = await getRole(user.id, p.workspaceId);
  if (!roleAllows(role, access)) throw new ForbiddenError();
  return { user, page: p, role: role! };
}
