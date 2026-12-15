"use client";
import { HocuspocusProvider } from "@hocuspocus/provider";
import { useEffect, useState } from "react";
import * as Y from "yjs";
import { documentNameForPage } from "./plaintext";

export const COLLAB_URL = process.env.NEXT_PUBLIC_COLLAB_URL ?? "ws://localhost:3101";

const COLORS = ["#e03e3e", "#d9730d", "#dfab01", "#0f7b6c", "#0b6e99", "#6940a5", "#ad1a72", "#64473a"];
export function colorForUser(id: string) {
  let h = 0;
  for (const c of id) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return COLORS[h % COLORS.length];
}

export interface Collaborator {
  clientId: number;
  name: string;
  color: string;
}

/**
 * Crée un provider Hocuspocus pour une page. L'auth se fait via le cookie de session
 * (même site que l'app) ; le token est un simple marqueur pour déclencher onAuthenticate.
 */
export function useCollabProvider(pageId: string) {
  const [state, setState] = useState<{ doc: Y.Doc; provider: HocuspocusProvider; pageId: string } | null>(null);
  const [status, setStatus] = useState<"connecting" | "connected" | "disconnected">("connecting");
  const [synced, setSynced] = useState(false);

  useEffect(() => {
    const doc = new Y.Doc();
    const provider = new HocuspocusProvider({
      url: COLLAB_URL,
      name: documentNameForPage(pageId),
      document: doc,
      token: "session-cookie",
      onStatus: ({ status }) => setStatus(status as typeof status),
      onSynced: () => setSynced(true),
    });
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setState({ doc, provider, pageId });
    setSynced(false);
    return () => {
      provider.destroy();
      doc.destroy();
    };
  }, [pageId]);

  return { ...(state?.pageId === pageId ? state : { doc: null, provider: null }), status, synced };
}

export function useCollaborators(provider: HocuspocusProvider | null) {
  const [users, setUsers] = useState<Collaborator[]>([]);
  useEffect(() => {
    const awareness = provider?.awareness;
    if (!awareness) return;
    const update = () => {
      const list: Collaborator[] = [];
      awareness.getStates().forEach((s, clientId) => {
        if (clientId === awareness.clientID) return;
        const u = (s as { user?: { name: string; color: string } }).user;
        if (u) list.push({ clientId, name: u.name, color: u.color });
      });
      setUsers(list);
    };
    awareness.on("change", update);
    update();
    return () => awareness.off("change", update);
  }, [provider]);
  return users;
}
