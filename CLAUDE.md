# mydoc — instructions pour l'agent

Clone de Notion : pages imbriquées, éditeur par blocs collaboratif, bases de données dont chaque ligne est une page.
Lire aussi `AGENTS.md` (règles Next.js 16 : la doc de la version installée est dans `node_modules/next/dist/docs/`).
Skills projet par techno : `.claude/skills/` (point d'entrée `mydoc-overview`).

## Stack (ne pas réinventer)
- Next.js 16 App Router (`cacheComponents` désactivé volontairement : app 100 % authentifiée), `src/proxy.ts` (ex-middleware).
- Auth : better-auth (`src/lib/auth/server.ts`) + ProConnect via `genericOAuth` → `signIn.social({ provider: "proconnect" })`,
  callback `/api/auth/callback/proconnect`. Le userinfo ProConnect est un **JWT signé** : `src/lib/auth/proconnect.ts`.
- Éditeur : BlockNote 0.57 (`@blocknote/mantine`), collaboration Yjs via `CollaborationExtension` de `@blocknote/core/yjs`.
  Blocs custom dans `src/components/editor/blocks.tsx`. **Jamais d'éditeur maison.**
- Temps réel : serveur Hocuspocus séparé `collab/server.ts` (auth par cookie better-auth, persistance `page_doc`).
- UI : shadcn/ui en **Base UI** (pas Radix) → composition via `render={<button/>}`, pas `asChild`.
  Trigger non-`<button>` ⇒ `nativeButton={false}`. `DropdownMenuLabel` doit être dans un `DropdownMenuGroup`.
- Données : Drizzle + Postgres. Tables bas niveau dans `src/lib/db/schema.ts`.
- Tables/DnD : TanStack Table n'est pas nécessaire pour l'instant ; DnD = dnd-kit ; ordre = `fractional-indexing` (`src/lib/ordering.ts`).

## Architecture
- `src/lib/database-engine/` : logique **pure** des bases (filtres, tris, groupes, conversions). Tout ajout ici = test unitaire.
- `src/server/actions/*.ts` : server actions (`"use server"`). Chaque action valide avec zod et appelle la DAL
  (`src/server/dal.ts` : `requireUser/requireWorkspace/requirePage`). N'exporter **que** des fonctions appelables par le client :
  un helper interne exporté depuis un fichier `"use server"` devient un endpoint public → le mettre dans `src/server/*.ts`.
- Client : React Query (`src/hooks/queries.ts`, `src/hooks/use-database.ts`) avec mises à jour optimistes.
- Une ligne de base = une `page` avec `parentKind = "database"` ; valeurs dans `page.properties[propertyId]`.

## Commandes
| But | Commande |
|---|---|
| Postgres dev (5442) + test (5443) | `pnpm db:up` |
| Migrations | `pnpm db:generate` (après modif du schéma) puis `pnpm db:migrate` |
| Données de démo | `pnpm db:seed` → `demo@mydoc.local` / `motdepasse123` |
| Dev (web :3100 + collab :3101) | `pnpm dev` |
| Vérification rapide | `pnpm verify` (typecheck + lint + vitest) |
| E2E (base, ports 3200/3201 et ProConnect simulés) | `pnpm test:e2e` |

## Harnais
- Hook `PostToolUse` : prettier + eslint --fix sur chaque fichier édité ; erreurs ESLint renvoyées à l'agent.
- Hook `Stop` : `pnpm verify` doit être vert avant de rendre la main.
- Toute nouvelle fonctionnalité visible ⇒ un scénario Playwright dans `tests/e2e/` (utiliser les `data-testid`
  et `tests/e2e/helpers.ts`, notamment `createVia` qui attend la navigation et `dragTo` pour dnd-kit).
- Avant de déclarer une tâche UI terminée : lancer `pnpm test:e2e`.
