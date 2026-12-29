# mydoc

Dynamic documentation tool: nested pages, real-time collaborative block editor,
databases (table, Kanban, list, gallery, calendar) where each row is a page.

**Language:** The codebase and UI are **English-only** (including demo seed labels and agent documentation).

## Getting started

```bash
pnpm install
cp .env.example .env            # set BETTER_AUTH_SECRET (openssl rand -base64 32)
pnpm db:up                      # Postgres dev (5442) and test (5443) via Docker
pnpm db:migrate && pnpm db:seed
pnpm dev                        # http://localhost:3100 — demo@mydoc.local / motdepasse123
```

## ProConnect

1. Register the application on the ProConnect partner portal (integration environment first).
2. Redirect URL: `http://localhost:3100/api/auth/callback/proconnect`,
   logout URL: `http://localhost:3100/login`.
3. Set `PROCONNECT_CLIENT_ID` / `PROCONNECT_CLIENT_SECRET` (and `PROCONNECT_DISCOVERY_URL` for production).
   The “Sign in with ProConnect” button appears once the client ID is set.
4. In production, `ENABLE_PASSWORD_AUTH=false` to allow only ProConnect.

## Features

- Sidebar: page tree (drag-and-drop to reorder/nest), favorites, trash, workspaces, members and roles.
- Pages: emoji icon, cover, title, full width, breadcrumbs, ⌘K full-text search.
- BlockNote editor: English slash menu, sub-pages `/page`, embedded databases, mentions `@`, images.
- Collaboration: Yjs + Hocuspocus, cursors and presence.
- Databases: 13 property types (select, status, date, person, relation…), filters, sorts, grouping,
  table / Kanban / list / gallery / calendar views, row side peek.
- Marketplace: workspace owners enable ready-made features.
  - Sprints: linked Tasks and Sprints databases, one current sprint, unfinished tasks carried over to the next one.
    Add as many boards as needed, with `/sprint` in a page or from the marketplace.

## Production

Two processes: `next start` and `tsx collab/server.ts`. Serve the collab server **on the same site** as the app
(e.g. `wss://app.example.com/collab` via reverse proxy): it authenticates with the session cookie.
Replace local `/uploads` storage with object storage (S3) in `src/app/api/upload/route.ts`.

## Tests

`pnpm verify` (types, lint, unit), `pnpm test:integration` (server actions on the test database) and `pnpm test:e2e` (Playwright: pages, databases, two-browser collaboration,
ProConnect sign-in against a mock OIDC provider). See `CLAUDE.md` for the agent harness.
