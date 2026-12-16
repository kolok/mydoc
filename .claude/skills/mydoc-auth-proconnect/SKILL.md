---
name: mydoc-auth-proconnect
description: >-
  mydoc authentication with better-auth and ProConnect OIDC (genericOAuth, JWT userinfo, callback). Use for
  login, session, ProConnect OAuth, auth env vars, or /api/auth routes.
---

# mydoc — Auth & ProConnect

## Stack

- **better-auth**: `src/lib/auth/server.ts`
- **ProConnect**: `genericOAuth` → `signIn.social({ provider: "proconnect" })`
- Callback: `/api/auth/callback/proconnect`
- ProConnect userinfo = **signed JWT**: `src/lib/auth/proconnect.ts`

## Local setup (README)

1. Register the app on the ProConnect partner portal (integration first).
2. Redirect: `http://localhost:3100/api/auth/callback/proconnect`
3. Logout: `http://localhost:3100/login`
4. `.env`: `PROCONNECT_CLIENT_ID`, `PROCONNECT_CLIENT_SECRET`, `PROCONNECT_DISCOVERY_URL` (prod)
5. `BETTER_AUTH_SECRET`: `openssl rand -base64 32`
6. ProConnect button appears once `PROCONNECT_CLIENT_ID` is set.
7. Production: `ENABLE_PASSWORD_AUTH=false` for ProConnect-only sign-in.

## Collaboration

The Hocuspocus server (`collab/server.ts`) authenticates with the better-auth **session cookie** — do not invent a second mechanism.

## E2E tests

`pnpm test:e2e` mocks ProConnect with a mock OIDC provider (`oauth2-mock-server`).

## Demo account (non-ProConnect)

`demo@mydoc.local` / `motdepasse123` after `pnpm db:seed`.
