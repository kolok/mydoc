# mydoc

Outil de documentation orienté base de données, à la Notion : pages imbriquées, éditeur par blocs collaboratif en temps réel,
bases de données (tableau, Kanban, liste, galerie, calendrier) dont chaque ligne est une page.

## Démarrage

```bash
pnpm install
cp .env.example .env            # puis renseigner BETTER_AUTH_SECRET (openssl rand -base64 32)
pnpm db:up                      # Postgres dev (5442) et test (5443) via Docker
pnpm db:migrate && pnpm db:seed
pnpm dev                        # http://localhost:3100 — demo@mydoc.local / motdepasse123
```

## ProConnect

1. Déclarer l'application sur l'espace partenaires ProConnect (environnement d'intégration d'abord).
2. URL de redirection : `http://localhost:3100/api/auth/callback/proconnect`,
   URL de déconnexion : `http://localhost:3100/login`.
3. Renseigner `PROCONNECT_CLIENT_ID` / `PROCONNECT_CLIENT_SECRET` (et `PROCONNECT_DISCOVERY_URL` pour la production).
   Le bouton « S'identifier avec ProConnect » apparaît dès que l'identifiant client est défini.
4. En production, `ENABLE_PASSWORD_AUTH=false` pour n'autoriser que ProConnect.

## Fonctionnalités
- Sidebar : arbre de pages (glisser-déposer pour réordonner / imbriquer), favoris, corbeille, espaces de travail, membres et rôles.
- Pages : icône emoji, couverture, titre, pleine largeur, fil d'Ariane, recherche plein texte ⌘K.
- Éditeur BlockNote : slash menu en français, sous-pages `/page`, bases intégrées `/base`, mentions `@`, images.
- Collaboration : Yjs + Hocuspocus, curseurs et présence.
- Bases : 13 types de propriétés (select, statut, date, personne, relation…), filtres, tris, groupement,
  vues tableau / Kanban / liste / galerie / calendrier, aperçu latéral des lignes.

## Production
Deux processus : `next start` et `tsx collab/server.ts`. Servir le serveur collab **sur le même site** que l'app
(ex. `wss://app.exemple.fr/collab` via le reverse-proxy) : il s'authentifie avec le cookie de session.
Remplacer le stockage local `/uploads` par un stockage objet (S3) dans `src/app/api/upload/route.ts`.

## Tests
`pnpm verify` (types, lint, unitaires) et `pnpm test:e2e` (Playwright : pages, bases, collaboration à deux navigateurs,
connexion ProConnect contre un fournisseur OIDC simulé). Voir `CLAUDE.md` pour le harnais agent.
