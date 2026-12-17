import type { ThreadData } from "@blocknote/core/comments";
import { describe, expect, it } from "vitest";
import * as Y from "yjs";
import {
  createThreadStore,
  isPageThread,
  PAGE_THREAD_METADATA,
  THREADS_MAP_NAME,
  toCommentUsers,
} from "@/components/editor/comments";
import { yDocToPlaintext } from "@/lib/collab/plaintext";

const body = [{ type: "paragraph", content: "Hello" }];

describe("comments", () => {
  it("resolves every requested user, including former members", () => {
    const users = toCommentUsers(["u1", "u2"], [{ id: "u1", name: "Alice", image: "https://example.test/a.png" }]);
    expect(users[0]).toMatchObject({ id: "u1", username: "Alice", avatarUrl: "https://example.test/a.png" });
    expect(users[1]).toMatchObject({ id: "u2", username: "Former member" });
    expect(users[1].avatarUrl).toMatch(/^data:image\/svg\+xml/);
  });

  it("stores threads in the page Y.Doc, outside the indexed document text", async () => {
    const doc = new Y.Doc();
    const store = createThreadStore(doc, "u1", true);
    const thread = await store.createThread({ initialComment: { body }, metadata: PAGE_THREAD_METADATA });
    expect(isPageThread(thread)).toBe(true);
    expect(doc.getMap(THREADS_MAP_NAME).has(thread.id)).toBe(true);
    expect(yDocToPlaintext(doc)).toBe("");
  });

  it("distinguishes page-level threads from inline ones", () => {
    const inline = { metadata: undefined } as unknown as ThreadData;
    expect(isPageThread(inline)).toBe(false);
  });

  it("prevents viewers from writing comments", async () => {
    const store = createThreadStore(new Y.Doc(), "u1", false);
    expect(store.auth.canCreateThread()).toBe(false);
    await expect(store.createThread({ initialComment: { body } })).rejects.toThrow();
  });
});
