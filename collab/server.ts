/**
 * Serveur de collaboration temps réel (Hocuspocus / Yjs).
 * - Authentifie chaque connexion avec la session better-auth (cookie envoyé au handshake WebSocket).
 * - Vérifie le rôle dans l'espace de travail de la page (viewer → lecture seule).
 * - Persiste l'état Yjs dans `page_doc` + texte brut pour la recherche.
 */
import "dotenv/config";
import { Database } from "@hocuspocus/extension-database";
import { Server } from "@hocuspocus/server";
import { and, eq } from "drizzle-orm";
import * as Y from "yjs";
import { auth } from "../src/lib/auth/server";
import { pageIdFromDocumentName, yDocToPlaintext } from "../src/lib/collab/plaintext";
import { db } from "../src/lib/db";
import { page, pageDoc, workspaceMember } from "../src/lib/db/schema";
import { roleAllows } from "../src/lib/permissions";

interface Context {
  userId: string;
  userName: string;
  pageId: string;
}

const port = Number(process.env.COLLAB_PORT ?? 3101);
const allowedOrigins = (process.env.COLLAB_ALLOWED_ORIGINS ?? process.env.BETTER_AUTH_URL ?? "http://localhost:3100")
  .split(",")
  .map((s) => s.trim());

export function createCollabServer() {
  return new Server<Context>({
    port,
    name: "mydoc-collab",
    quiet: true,
    debounce: 1500,
    maxDebounce: 8000,
    async onAuthenticate({ requestHeaders, documentName, connectionConfig }) {
      const origin = requestHeaders.get("origin");
      if (origin && !allowedOrigins.includes(origin)) throw new Error("Origine refusée");
      const pageId = pageIdFromDocumentName(documentName);
      if (!pageId) throw new Error("Document inconnu");
      const session = await auth.api.getSession({ headers: requestHeaders });
      if (!session) throw new Error("Non authentifié");
      const [p] = await db.select({ workspaceId: page.workspaceId }).from(page).where(eq(page.id, pageId));
      if (!p) throw new Error("Page introuvable");
      const [m] = await db
        .select({ role: workspaceMember.role })
        .from(workspaceMember)
        .where(and(eq(workspaceMember.workspaceId, p.workspaceId), eq(workspaceMember.userId, session.user.id)));
      if (!roleAllows(m?.role, "read")) throw new Error("Accès refusé");
      if (!roleAllows(m?.role, "edit")) connectionConfig.readOnly = true;
      return { userId: session.user.id, userName: session.user.name, pageId };
    },
    extensions: [
      new Database({
        fetch: async ({ documentName }) => {
          const pageId = pageIdFromDocumentName(documentName);
          if (!pageId) return null;
          const [row] = await db.select({ state: pageDoc.state }).from(pageDoc).where(eq(pageDoc.pageId, pageId));
          return row?.state ?? null;
        },
        store: async ({ documentName, state, document, lastContext }) => {
          const pageId = pageIdFromDocumentName(documentName);
          if (!pageId) return;
          const plaintext = yDocToPlaintext(document as unknown as Y.Doc);
          const bytes = new Uint8Array(state);
          await db
            .insert(pageDoc)
            .values({ pageId, state: bytes, plaintext, updatedAt: new Date() })
            .onConflictDoUpdate({ target: pageDoc.pageId, set: { state: bytes, plaintext, updatedAt: new Date() } });
          await db
            .update(page)
            .set({ updatedAt: new Date(), ...(lastContext?.userId && { lastEditedBy: lastContext.userId }) })
            .where(eq(page.id, pageId));
        },
      }),
    ],
  });
}

const server = createCollabServer();
server.listen().then(() => {
  console.log(`[collab] Hocuspocus prêt sur ws://localhost:${port}`);
});
