import { eq } from "drizzle-orm";
import { db } from "../db";
import { page, workspace, workspaceInvite, workspaceMember } from "../db/schema";
import { positionAfter } from "../ordering";

/**
 * Called when a user is created: accepts pending invites,
 * otherwise creates a personal workspace with a home page.
 */
export async function bootstrapUser(u: { id: string; name: string; email: string }) {
  const invites = await db.select().from(workspaceInvite).where(eq(workspaceInvite.email, u.email.toLowerCase()));
  if (invites.length > 0) {
    for (const inv of invites) {
      await db
        .insert(workspaceMember)
        .values({ workspaceId: inv.workspaceId, userId: u.id, role: inv.role })
        .onConflictDoNothing();
      await db.delete(workspaceInvite).where(eq(workspaceInvite.id, inv.id));
    }
    return;
  }
  const firstName = u.name.split(" ")[0] || "My";
  const [ws] = await db
    .insert(workspace)
    .values({ name: `${firstName}'s workspace`, icon: "🏠" })
    .returning();
  await db.insert(workspaceMember).values({ workspaceId: ws.id, userId: u.id, role: "owner" });
  await db.insert(page).values({
    workspaceId: ws.id,
    title: "Welcome",
    icon: "👋",
    position: positionAfter(null),
    createdBy: u.id,
    lastEditedBy: u.id,
  });
  return ws;
}
