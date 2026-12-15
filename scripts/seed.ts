/**
 * Données de démonstration : un utilisateur, des pages imbriquées et une base « Projets ».
 * Idempotent : ne fait rien si l'utilisateur existe déjà.
 */
import "dotenv/config";
import { and, eq, isNull } from "drizzle-orm";
import { auth } from "../src/lib/auth/server";
import { db } from "../src/lib/db";
import { databaseProperty, databaseView, page, user, workspaceMember } from "../src/lib/db/schema";
import { positionsAfter } from "../src/lib/ordering";

export const DEMO = { email: "demo@mydoc.local", password: "motdepasse123", name: "Camille Demo" };

export async function seed() {
  const [existing] = await db.select().from(user).where(eq(user.email, DEMO.email));
  if (existing) {
    console.log(`Seed déjà présent (${DEMO.email})`);
    return;
  }
  await auth.api.signUpEmail({ body: DEMO });
  const [u] = await db.select().from(user).where(eq(user.email, DEMO.email));
  const [m] = await db.select().from(workspaceMember).where(eq(workspaceMember.userId, u.id));
  const ws = m.workspaceId;
  const [welcome] = await db
    .select()
    .from(page)
    .where(and(eq(page.workspaceId, ws), isNull(page.parentId)));
  const [p1, p2, p3] = positionsAfter(welcome.position, 3);

  const [guide] = await db
    .insert(page)
    .values({
      workspaceId: ws,
      title: "Guide de démarrage",
      icon: "📘",
      position: p1,
      createdBy: u.id,
      lastEditedBy: u.id,
    })
    .returning();
  await db.insert(page).values({
    workspaceId: ws,
    parentId: guide.id,
    parentKind: "page",
    title: "Raccourcis clavier",
    icon: "⌨️",
    position: positionsAfter(null, 1)[0],
    createdBy: u.id,
  });

  const [projects] = await db
    .insert(page)
    .values({
      workspaceId: ws,
      kind: "database",
      title: "Projets",
      icon: "🚀",
      position: p2,
      createdBy: u.id,
      coverUrl: "gradient:2",
    })
    .returning();
  const [pp1, pp2, pp3, pp4, pp5] = positionsAfter(null, 5);
  const [titleProp, statusProp, tagsProp, dateProp, budgetProp] = await db
    .insert(databaseProperty)
    .values([
      { databaseId: projects.id, name: "Nom", type: "title", config: {}, position: pp1 },
      {
        databaseId: projects.id,
        name: "Statut",
        type: "status",
        position: pp2,
        config: {
          options: [
            { id: "todo", name: "À faire", color: "gray" },
            { id: "doing", name: "En cours", color: "blue" },
            { id: "done", name: "Terminé", color: "green" },
          ],
        },
      },
      {
        databaseId: projects.id,
        name: "Étiquettes",
        type: "multi_select",
        position: pp3,
        config: {
          options: [
            { id: "web", name: "Web", color: "purple" },
            { id: "infra", name: "Infra", color: "orange" },
            { id: "design", name: "Design", color: "pink" },
          ],
        },
      },
      { databaseId: projects.id, name: "Échéance", type: "date", config: {}, position: pp4 },
      { databaseId: projects.id, name: "Budget", type: "number", config: { numberFormat: "euro" }, position: pp5 },
    ])
    .returning();
  void titleProp;
  const [v1, v2, v3] = positionsAfter(null, 3);
  await db.insert(databaseView).values([
    { databaseId: projects.id, name: "Tableau", type: "table", config: {}, position: v1 },
    { databaseId: projects.id, name: "Kanban", type: "board", config: { groupBy: statusProp.id }, position: v2 },
    {
      databaseId: projects.id,
      name: "Calendrier",
      type: "calendar",
      config: { datePropertyId: dateProp.id },
      position: v3,
    },
  ]);
  const today = new Date();
  const iso = (offset: number) => new Date(today.getTime() + offset * 86400000).toISOString().slice(0, 10);
  const rows = [
    { title: "Refonte du site", icon: "🎨", s: "doing", t: ["web", "design"], d: iso(3), b: 12000 },
    { title: "Migration Kubernetes", icon: "☸️", s: "todo", t: ["infra"], d: iso(10), b: 30000 },
    { title: "Application mobile", icon: "📱", s: "todo", t: ["web"], d: iso(20), b: 45000 },
    { title: "Charte graphique", icon: "🖌️", s: "done", t: ["design"], d: iso(-5), b: 5000 },
  ];
  const rowPos = positionsAfter(null, rows.length);
  await db.insert(page).values(
    rows.map((r, i) => ({
      workspaceId: ws,
      parentId: projects.id,
      parentKind: "database" as const,
      title: r.title,
      icon: r.icon,
      position: rowPos[i],
      createdBy: u.id,
      lastEditedBy: u.id,
      properties: {
        [statusProp.id]: r.s,
        [tagsProp.id]: r.t,
        [dateProp.id]: { start: r.d },
        [budgetProp.id]: r.b,
      },
    })),
  );
  await db
    .insert(page)
    .values({ workspaceId: ws, title: "Notes de réunion", icon: "📝", position: p3, createdBy: u.id });
  console.log(`Seed OK — connectez-vous avec ${DEMO.email} / ${DEMO.password}`);
}

if (import.meta.url === `file://${process.argv[1]}`) {
  await seed();
  process.exit(0);
}
