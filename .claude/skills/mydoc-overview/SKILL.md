---
name: mydoc-overview
description: >-
  Vue d'ensemble du dépôt mydoc (clone Notion), démarrage, stack et index des skills projet. À utiliser
  en début de tâche sur ce repo ou quand le contexte produit/architecture est nécessaire.
---

# mydoc — Vue d'ensemble

Outil de documentation orienté bases de données : pages imbriquées, éditeur par blocs collaboratif,
bases (tableau, Kanban, liste, galerie, calendrier) dont chaque ligne est une page.

## Démarrage rapide

```bash
pnpm install
cp .env.example .env
pnpm db:up && pnpm db:migrate && pnpm db:seed
pnpm dev    # http://localhost:3100
```

Compte démo : `demo@mydoc.local` / `motdepasse123`

## Documentation agent

- `CLAUDE.md` — stack, architecture, commandes, harnais (source de vérité détaillée)
- `AGENTS.md` — règles Next.js 16
- `README.md` — ProConnect, production, tests

## Skills par technologie (`.claude/skills/`)

| Skill | Domaine |
|-------|---------|
| `mydoc-nextjs` | App Router, proxy, server actions, DAL |
| `mydoc-auth-proconnect` | better-auth, ProConnect |
| `mydoc-blocknote-collab` | BlockNote, Yjs, Hocuspocus |
| `mydoc-databases` | Drizzle, database-engine, vues |
| `mydoc-ui-shadcn` | Base UI, shadcn |
| `mydoc-testing` | verify, Vitest, Playwright |

Charger le skill qui correspond à la tâche avant d'implémenter.

## Production (README)

- Deux processus : Next + `collab/server.ts`
- Collab derrière le même domaine (WebSocket reverse-proxy)
- Remplacer `/uploads` local par stockage objet (S3) dans `src/app/api/upload/route.ts`