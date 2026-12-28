import "server-only";
import { databaseProps } from "@/components/editor/block-props";
import type { Tx } from "@/lib/db";
import { pageDoc } from "@/lib/db/schema";
import { FRAGMENT_NAME, yDocToPlaintext } from "@/lib/collab/plaintext";

/**
 * Writes the content of a page that was just created: the given databases, one below the other.
 * Only for new pages: once a page is open, the collaboration server owns its document.
 */
export async function writeDatabasesPage(tx: Tx, pageId: string, databaseIds: string[]) {
  // Loaded on demand: the editor is large and only needed to install a feature.
  const [{ BlockNoteEditor, BlockNoteSchema, createBlockSpec, defaultBlockSpecs }, { blocksToYDoc }, Y] =
    await Promise.all([import("@blocknote/core"), import("@blocknote/core/yjs"), import("yjs")]);
  // `blocks.tsx` is a client module: here, only the shape of the block matters, it is never rendered.
  const database = createBlockSpec(
    { type: "database", propSchema: databaseProps, content: "none" },
    {
      render: () => {
        throw new Error("Not rendered on the server");
      },
    },
  );
  const schema = BlockNoteSchema.create({ blockSpecs: { ...defaultBlockSpecs, database: database() } });
  const doc = blocksToYDoc(
    BlockNoteEditor.create({ schema }),
    [...databaseIds.map((databaseId) => ({ type: "database" as const, props: { databaseId } })), { type: "paragraph" }],
    FRAGMENT_NAME,
  );
  await tx.insert(pageDoc).values({ pageId, state: Y.encodeStateAsUpdate(doc), plaintext: yDocToPlaintext(doc) });
}
