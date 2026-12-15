---
name: mydoc-blocknote-collab
description: >-
  Éditeur BlockNote 0.57 et collaboration temps réel Yjs/Hocuspocus dans mydoc. À utiliser pour blocs,
  slash menu, mentions, sous-pages, intégration bases dans l'éditeur, curseurs ou persistance page_doc.
---

# mydoc — BlockNote & collaboration

## Règle absolue

**Jamais d'éditeur maison.** Utiliser BlockNote 0.57 (`@blocknote/mantine`, `@blocknote/react`, `@blocknote/core`).

## Fichiers

| Rôle | Chemin |
|------|--------|
| Blocs custom (`/page`, `/base`, etc.) | `src/components/editor/blocks.tsx` |
| Serveur temps réel | `collab/server.ts` |
| Persistance | table `page_doc` |

## Collaboration

- Extension : `CollaborationExtension` de `@blocknote/core/yjs`
- Stack : **Yjs** + **Hocuspocus** (`@hocuspocus/server`, provider côté client)
- Auth collab : cookie better-auth (même site que l'app en prod)

## Fonctionnalités éditeur (README)

- Slash menu en français
- Sous-pages `/page`, bases intégrées `/base`
- Mentions `@`, images

## Production

Servir le collab **sur le même site** que Next (ex. `wss://app.exemple.fr/collab` via reverse-proxy). Deux processus : `next start` et `tsx collab/server.ts`.

## Dev

```bash
pnpm dev    # web :3100, collab :3101
```

## E2E

- Éditeur : `.notion-editor [contenteditable=true]`
- Sync : `data-testid="editor"` avec `data-synced="true"` (`waitEditorSynced` dans `tests/e2e/helpers.ts`)