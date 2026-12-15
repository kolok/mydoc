/**
 * Real-time collaboration server (Hocuspocus / Yjs).
 * - Authenticates each connection with the better-auth session (cookie on WebSocket handshake).
 * - Checks workspace role for the page (viewer → read-only).
 * - Persists Yjs state in `page_doc` + plaintext for search.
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
      if (origin && !allowedOrigins.includes(origin)) throw new Error("Origin denied");
      const pageId = pageIdFromDocumentName(documentName);
      if (!pageId) throw new Error("Unknown document");
      const session = await auth.api.getSession({ headers: requestHeaders });
      if (!session) throw new Error("Unauthenticated");
      const [p] = await db.select({ workspaceId: page.workspaceId }).from(page).where(eq(page.id, pageId));
      if (!p) throw new Error("Page not found");
      const [m] = await db
        .select({ role: workspaceMember.role })
        .from(workspaceMember)
        .where(and(eq(workspaceMember.workspaceId, p.workspaceId), eq(workspaceMember.userId, session.user.id)));
      if (!roleAllows(m?.role, "read")) throw new Error("Access denied");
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
  console.log(`[collab] Hocuspocus ready on ws://localhost:${port}`);
});
