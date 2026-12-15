---
name: mydoc-auth-proconnect
description: >-
  Authentification mydoc avec better-auth et OIDC ProConnect (genericOAuth, JWT userinfo, callback).
  À utiliser pour login, session, OAuth ProConnect, variables d'environnement auth ou routes /api/auth.
---

# mydoc — Auth & ProConnect

## Stack

- **better-auth** : `src/lib/auth/server.ts`
- **ProConnect** : `genericOAuth` → `signIn.social({ provider: "proconnect" })`
- Callback : `/api/auth/callback/proconnect`
- Userinfo ProConnect = **JWT signé** : `src/lib/auth/proconnect.ts`

## Configuration locale (README)

1. Déclarer l'app sur l'espace partenaires ProConnect (intégration d'abord).
2. Redirect : `http://localhost:3100/api/auth/callback/proconnect`
3. Déconnexion : `http://localhost:3100/login`
4. `.env` : `PROCONNECT_CLIENT_ID`, `PROCONNECT_CLIENT_SECRET`, `PROCONNECT_DISCOVERY_URL` (prod)
5. `BETTER_AUTH_SECRET` : `openssl rand -base64 32`
6. Le bouton ProConnect apparaît dès que `PROCONNECT_CLIENT_ID` est défini.
7. Production : `ENABLE_PASSWORD_AUTH=false` pour n'autoriser que ProConnect.

## Collaboration

Le serveur Hocuspocus (`collab/server.ts`) s'authentifie avec le **cookie de session** better-auth — ne pas inventer un second mécanisme.

## Tests E2E

`pnpm test:e2e` simule ProConnect via un fournisseur OIDC mock (`oauth2-mock-server`).

## Compte démo (hors ProConnect)

`demo@mydoc.local` / `motdepasse123` après `pnpm db:seed`.