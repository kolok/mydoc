---
name: mydoc-nextjs
description: >-
  mydoc Next.js 16 App Router conventions (proxy, API routes, server actions, DAL). Use for routing,
  middleware/proxy, server actions, or server-side data access changes.
---

# mydoc — Next.js 16

## Before writing code

- Read `AGENTS.md` and installed docs in `node_modules/next/dist/docs/` (Next.js 16 APIs differ from older versions).
- `cacheComponents` is **intentionally disabled** (fully authenticated application).

## Key files

| Role                       | Path                                                                   |
| -------------------------- | ---------------------------------------------------------------------- |
| Proxy (ex-middleware)      | `src/proxy.ts`                                                         |
| DAL / guards               | `src/server/dal.ts` (`requireUser`, `requireWorkspace`, `requirePage`) |
| Server actions             | `src/server/actions/*.ts`                                              |
| Non-exposed server helpers | `src/server/*.ts` (not in a `"use server"` file)                       |

## Server actions

1. File starts with `"use server"`.
2. Validate input with **zod**.
3. Call the DAL before business logic.
4. **Export only** client-callable functions: a helper exported from `"use server"` becomes a public endpoint.

## Client data fetching

- React Query: `src/hooks/queries.ts`, `src/hooks/use-database.ts`.
- Prefer existing optimistic mutations over systematic refetches.

## Commands

```bash
pnpm dev          # web :3100 + collab :3101
pnpm verify       # typecheck + lint + vitest
```
