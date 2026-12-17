---
name: mydoc-blocknote-collab
description: >-
  BlockNote 0.57 editor and Yjs/Hocuspocus realtime collaboration in mydoc. Use for blocks, slash menu,
  mentions, sub-pages, inline databases, cursors, or page_doc persistence.
---

# mydoc — BlockNote & collaboration

## Absolute rule

**Never build a custom editor.** Use BlockNote 0.57 (`@blocknote/mantine`, `@blocknote/react`, `@blocknote/core`).

## Files

| Role                                    | Path                               |
| --------------------------------------- | ---------------------------------- |
| Custom blocks (`/page`, database, etc.) | `src/components/editor/blocks.tsx` |
| Realtime server                         | `collab/server.ts`                 |
| Persistence                             | `page_doc` table                   |

## Collaboration

- Extension: `CollaborationExtension` from `@blocknote/core/yjs`
- Stack: **Yjs** + **Hocuspocus** (`@hocuspocus/server`, client provider)
- Collab auth: better-auth cookie (same site as the app in production)

## Editor features (README)

- English slash menu (BlockNote `en` locale)
- Sub-pages `/page`, embedded databases
- Mentions `@`, images
- Comments: BlockNote `CommentsExtension` + `YjsThreadStore` (threads in the page Y.Doc, map `threads`,
  persisted with `page_doc`). Helpers in `src/components/editor/comments.ts`, Notion-like panel
  (page-level + inline threads, open/resolved) in `comments-panel.tsx`. Viewers get read-only auth.

## Production

Serve collab **on the same site** as Next (e.g. `wss://app.example.com/collab` via reverse proxy). Two processes: `next start` and `tsx collab/server.ts`.

## Dev

```bash
pnpm dev    # web :3100, collab :3101
```

## E2E

- Editor: `.notion-editor [contenteditable=true]`
- Sync: `data-testid="editor"` with `data-synced="true"` (`waitEditorSynced` in `tests/e2e/helpers.ts`)
