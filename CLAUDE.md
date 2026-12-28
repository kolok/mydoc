# mydoc — agent instructions

**Language:** The project is written entirely in **English** — UI copy, errors, seed data, code comments, tests, and agent docs. Do not introduce French user-facing text unless explicitly requested.

Dynamic documentation tool: nested pages, collaborative block editor, databases where each row is a page.
Also read `AGENTS.md` (Next.js 16 rules: installed docs live in `node_modules/next/dist/docs/`).
Project skills by area: `.claude/skills/` (start with `mydoc-overview`).

## Stack (do not reinvent)

- Next.js 16 App Router (`cacheComponents` intentionally off: fully authenticated app), `src/proxy.ts` (formerly middleware).
- Auth: better-auth (`src/lib/auth/server.ts`) + ProConnect via `genericOAuth` → `signIn.social({ provider: "proconnect" })`,
  callback `/api/auth/callback/proconnect`. ProConnect userinfo is a **signed JWT**: `src/lib/auth/proconnect.ts`.
- Editor: BlockNote 0.57 (`@blocknote/mantine`), Yjs collaboration via `CollaborationExtension` from `@blocknote/core/yjs`.
  Custom blocks in `src/components/editor/blocks.tsx`. **Never build a custom editor.**
- Realtime: separate Hocuspocus server `collab/server.ts` (better-auth cookie auth, `page_doc` persistence).
- UI: shadcn/ui on **Base UI** (not Radix) → compose with `render={<button/>}`, not `asChild`.
  Non-`<button>` trigger ⇒ `nativeButton={false}`. `DropdownMenuLabel` must be inside a `DropdownMenuGroup`.
- Data: Drizzle + Postgres. Low-level tables in `src/lib/db/schema.ts`.
- Tables/DnD: TanStack Table not required for now; DnD = dnd-kit; ordering = `fractional-indexing` (`src/lib/ordering.ts`).

## Architecture

- `src/lib/database-engine/`: **pure** database logic (filters, sorts, groups, coercion). Every addition here needs a unit test.
- `src/server/actions/*.ts`: server actions (`"use server"`). Each action validates with zod and calls the DAL
  (`src/server/dal.ts`: `requireUser` / `requireWorkspace` / `requirePage`). Export **only** client-callable functions:
  an internal helper exported from a `"use server"` file becomes a public endpoint → put it in `src/server/*.ts`.
- Marketplace: one folder per feature, `src/marketplace/<feature>/`, listed in `registry.server.ts`, and in
  `registry.client.tsx` for its interface. Its own tests live in its folder (`*.integration.test.ts`, `*.unit.test.ts`).
  The rest of the app never imports a feature directly (ESLint checks it): it goes through `src/server/features.ts`.
  A feature adds **no table, column or migration**: only databases with `systemKey` properties, and rules
  (`src/marketplace/types.ts`). Its actions start with `requireFeature`. Example: `src/marketplace/example/`
  (shown when `MARKETPLACE_EXAMPLE=true`). A rule refuses an operation with a `RefusalError` (`src/lib/refusal.ts`), so
  that its message reaches the user in production.
- Client: React Query (`src/hooks/queries.ts`, `src/hooks/use-database.ts`) with optimistic updates.
- A database row = a `page` with `parentKind = "database"`; values in `page.properties[propertyId]`.

## Commands

| Purpose                                                | Command                                                                  |
| ------------------------------------------------------ | ------------------------------------------------------------------------ |
| Postgres dev (5442) + test (5443)                      | `pnpm db:up`                                                             |
| Migrations                                             | `pnpm db:generate` (after schema change) then `pnpm db:migrate`          |
| Demo data                                              | `pnpm db:seed` → `demo@mydoc.local` / `motdepasse123`                    |
| Dev (web :3100 + collab :3101)                         | `pnpm dev`                                                               |
| Quick check                                            | `pnpm verify` or `make check` (typecheck + format-check + lint + vitest) |
| Auto-fix (prettier + eslint)                           | `make fix`                                                               |
| Server actions against the test DB (port 5443)         | `pnpm test:integration`                                                  |
| E2E (dedicated DB, ports 3200/3201, mocked ProConnect) | `pnpm test:e2e`                                                          |

## Agent harness

- `PostToolUse` hook: prettier + eslint --fix on each edited file; ESLint errors are returned to the agent.
- `Stop` hook: `pnpm verify` must pass before handing back.
- Any new visible feature ⇒ a Playwright scenario in `tests/e2e/` (use `data-testid` values and
  `tests/e2e/helpers.ts`, especially `createVia` for navigation and `dragTo` for dnd-kit).
- Before marking UI work done: run `pnpm test:e2e`.
