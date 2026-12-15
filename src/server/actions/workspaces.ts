"use server";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/lib/db";
import { user, workspace, workspaceInvite, workspaceMember } from "@/lib/db/schema";
import { positionAfter } from "@/lib/ordering";
import { page } from "@/lib/db/schema";
import { requireUser, requireWorkspace } from "../dal";

export async function createWorkspace(name: string) {
  const n = z.string().min(1).max(100).parse(name);
  const u = await requireUser();
  const [ws] = await db.insert(workspace).values({ name: n, icon: "📁" }).returning();
  await db.insert(workspaceMember).values({ workspaceId: ws.id, userId: u.id, role: "owner" });
  await db
    .insert(page)
    .values({ workspaceId: ws.id, title: "Accueil", icon: "🏠", position: positionAfter(null), createdBy: u.id });
  return ws;
}

export async function updateWorkspace(workspaceId: string, patch: { name?: string; icon?: string | null }) {
  const data = z
    .object({ name: z.string().min(1).max(100).optional(), icon: z.string().max(32).nullish() })
    .parse(patch);
  await requireWorkspace(workspaceId, "admin");
  await db.update(workspace).set(data).where(eq(workspace.id, workspaceId));
}

export async function getMembers(workspaceId: string) {
  await requireWorkspace(workspaceId);
  const [members, invites] = await Promise.all([
    db
      .select({ id: user.id, name: user.name, email: user.email, image: user.image, role: workspaceMember.role })
      .from(workspaceMember)
      .innerJoin(user, eq(user.id, workspaceMember.userId))
      .where(eq(workspaceMember.workspaceId, workspaceId)),
    db.select().from(workspaceInvite).where(eq(workspaceInvite.workspaceId, workspaceId)),
  ]);
  return { members, invites };
}

const roleSchema = z.enum(["owner", "editor", "viewer"]);

/** Ajoute directement un utilisateur existant, sinon crée une invitation acceptée à l'inscription. */
export async function inviteMember(workspaceId: string, email: string, role: "owner" | "editor" | "viewer" = "editor") {
  const e = z.email().parse(email).toLowerCase();
  const r = roleSchema.parse(role);
  await requireWorkspace(workspaceId, "admin");
  const [existing] = await db.select().from(user).where(eq(user.email, e));
  if (existing) {
    await db.insert(workspaceMember).values({ workspaceId, userId: existing.id, role: r }).onConflictDoNothing();
    return { added: true };
  }
  await db.insert(workspaceInvite).values({ workspaceId, email: e, role: r });
  return { added: false };
}

export async function updateMemberRole(workspaceId: string, userId: string, role: "owner" | "editor" | "viewer") {
  const r = roleSchema.parse(role);
  await requireWorkspace(workspaceId, "admin");
  await db
    .update(workspaceMember)
    .set({ role: r })
    .where(and(eq(workspaceMember.workspaceId, workspaceId), eq(workspaceMember.userId, userId)));
}

export async function removeMember(workspaceId: string, userId: string) {
  const { user: me } = await requireWorkspace(workspaceId, "admin");
  if (me.id === userId) throw new Error("Vous ne pouvez pas vous retirer vous-même");
  await db
    .delete(workspaceMember)
    .where(and(eq(workspaceMember.workspaceId, workspaceId), eq(workspaceMember.userId, userId)));
}

export async function cancelInvite(inviteId: string) {
  const [inv] = await db.select().from(workspaceInvite).where(eq(workspaceInvite.id, inviteId));
  if (!inv) return;
  await requireWorkspace(inv.workspaceId, "admin");
  await db.delete(workspaceInvite).where(eq(workspaceInvite.id, inviteId));
}
