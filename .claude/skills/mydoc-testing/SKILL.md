---
name: mydoc-testing
description: >-
  Tests et harnais agent mydoc : pnpm verify, Vitest (database-engine), Playwright E2E deux navigateurs,
  helpers createVia/dragTo. À utiliser avant de terminer une feature UI ou après changements de comportement.
---

# mydoc — Tests & harnais agent

## Vérification standard

```bash
pnpm verify       # typecheck + lint + vitest
pnpm test:e2e     # Playwright (ports 3200/3201, ProConnect simulé)
```

Le hook `Stop` (`.claude/settings.json`) exige `pnpm verify` vert avant fin de tâche agent.

## E2E — règles

- Nouvelle fonctionnalité **visible** ⇒ scénario dans `tests/e2e/`
- Utiliser les `data-testid` existants
- Helpers : `tests/e2e/helpers.ts`

| Helper | Usage |
|--------|--------|
| `createVia(page, trigger)` | Création qui navigue vers une nouvelle page |
| `dragTo(page, from, to)` | DnD dnd-kit (mouvements souris réels) |
| `newPage`, `openPage` | Arbre / titres |
| `waitEditorSynced` | Collab éditeur prête |

## Unitaires

- Cible principale : `src/lib/database-engine/**/*.test.ts` (ou co-localisés)
- Lancer : `pnpm test` / `pnpm test:watch`

## Post-édition

Hook `PostToolUse` : prettier + eslint --fix sur chaque fichier édité.

## Avant de déclarer une tâche UI terminée

Lancer `pnpm test:e2e` (cf. `CLAUDE.md`).