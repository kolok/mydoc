---
name: mydoc-nextjs
description: >-
  Conventions Next.js 16 App Router du projet mydoc (proxy, routes API, server actions, DAL).
  À utiliser pour toute modification de routing, middleware/proxy, actions serveur ou couche
  d'accès aux données côté serveur.
---

# mydoc — Next.js 16

## Avant d'écrire du code

- Lire `AGENTS.md` et la doc installée dans `node_modules/next/dist/docs/` (APIs Next.js 16 ≠ versions antérieures).
- `cacheComponents` est **désactivé** volontairement (application 100 % authentifiée).

## Fichiers clés

| Rôle | Chemin |
|------|--------|
| Proxy (ex-middleware) | `src/proxy.ts` |
| DAL / garde-fous | `src/server/dal.ts` (`requireUser`, `requireWorkspace`, `requirePage`) |
| Server actions | `src/server/actions/*.ts` |
| Helpers serveur non exposés | `src/server/*.ts` (pas dans un fichier `"use server"`) |

## Server actions

1. Fichier avec `"use server"` en tête.
2. Valider les entrées avec **zod**.
3. Appeler la DAL avant toute logique métier.
4. **N'exporter que** des fonctions appelables par le client : un helper exporté depuis `"use server"` devient un endpoint public.

## Client data fetching

- React Query : `src/hooks/queries.ts`, `src/hooks/use-database.ts`.
- Préférer les mutations optimistes déjà en place plutôt que des refetch systématiques.

## Commandes

```bash
pnpm dev          # web :3100 + collab :3101
pnpm verify       # typecheck + lint + vitest
```