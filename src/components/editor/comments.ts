"use client";
import type { User } from "@blocknote/core";
import { DefaultThreadStoreAuth, ThreadStoreAuth, type ThreadData } from "@blocknote/core/comments";
import { YjsThreadStore } from "@blocknote/core/yjs";
import type * as Y from "yjs";
import { colorForUser } from "@/lib/collab/client";

/** Name of the Y.Map holding comment threads, next to the document fragment in the page's Y.Doc. */
export const THREADS_MAP_NAME = "threads";

/** Metadata marking a page-level comment (Notion's "comment on page"): not anchored to any text. */
export const PAGE_THREAD_METADATA = { scope: "page" } as const;

export function isPageThread(thread: ThreadData) {
  return (thread.metadata as { scope?: string } | undefined)?.scope === PAGE_THREAD_METADATA.scope;
}

/** Viewers can read comments but not write them (their Hocuspocus connection is read-only anyway). */
class ReadOnlyThreadStoreAuth extends ThreadStoreAuth {
  canCreateThread() {
    return false;
  }
  canAddComment() {
    return false;
  }
  canUpdateComment() {
    return false;
  }
  canDeleteComment() {
    return false;
  }
  canDeleteThread() {
    return false;
  }
  canResolveThread() {
    return false;
  }
  canUnresolveThread() {
    return false;
  }
  canAddReaction() {
    return false;
  }
  canDeleteReaction() {
    return false;
  }
}

/**
 * Threads live in the page's Y.Doc, so they are synced and persisted by Hocuspocus
 * together with the content (`page_doc`).
 */
export function createThreadStore(doc: Y.Doc, userId: string, canComment: boolean) {
  const auth = canComment ? new DefaultThreadStoreAuth(userId, "editor") : new ReadOnlyThreadStoreAuth();
  return new YjsThreadStore(userId, doc.getMap(THREADS_MAP_NAME), auth);
}

/** Initials avatar used when a user has no profile image. */
export function initialsAvatar(name: string, id: string) {
  const letter = (name.trim()[0] ?? "?").toUpperCase().replace(/[<>&"']/g, "");
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64"><rect width="64" height="64" rx="32" fill="${colorForUser(id)}"/><text x="50%" y="50%" dy=".35em" text-anchor="middle" font-family="sans-serif" font-size="30" fill="#fff">${letter}</text></svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

export interface MemberInfo {
  id: string;
  name: string;
  image: string | null;
}

/**
 * Maps user ids to BlockNote users. Always returns an entry for every id: BlockNote's thread UI
 * throws when a referenced user (e.g. `resolvedBy`) cannot be resolved, which happens when
 * the author has since left the workspace.
 */
export function toCommentUsers(ids: string[], members: MemberInfo[]): User[] {
  return ids.map((id) => {
    const m = members.find((x) => x.id === id);
    const username = m?.name ?? "Former member";
    return { id, username, avatarUrl: m?.image || initialsAvatar(username, id), color: colorForUser(id) };
  });
}
