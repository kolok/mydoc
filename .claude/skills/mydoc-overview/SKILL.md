---
name: mydoc-overview
description: >-
  Overview of the mydoc repo (dynamic documentation tool), setup, stack, and project skill index. Use at the start of
  work on this repo or when product/architecture context is needed.
---

# mydoc — Overview

Database-oriented documentation: nested pages, collaborative block editor,
databases (table, Kanban, list, gallery, calendar) where each row is a page.

**Project language:** English throughout — UI, server messages, comments, tests, seed data, and agent docs.

## Quick start

```bash
pnpm install
cp .env.example .env
pnpm db:up && pnpm db:migrate && pnpm db:seed
pnpm dev    # http://localhost:3100
```

Demo account: `demo@mydoc.local` / `motdepasse123`

## Agent documentation

- `CLAUDE.md` — stack, architecture, commands, harness (detailed source of truth)
- `AGENTS.md` — Next.js 16 rules
- `README.md` — ProConnect, production, tests

## Skills by technology (`.claude/skills/`)

| Skill                    | Area                                   |
| ------------------------ | -------------------------------------- |
| `mydoc-nextjs`           | App Router, proxy, server actions, DAL |
| `mydoc-auth-proconnect`  | better-auth, ProConnect                |
| `mydoc-blocknote-collab` | BlockNote, Yjs, Hocuspocus             |
| `mydoc-databases`        | Drizzle, database-engine, views        |
| `mydoc-features`         | Marketplace, Sprints                   |
| `mydoc-ui-shadcn`        | Base UI, shadcn                        |
| `mydoc-testing`          | verify, Vitest, Playwright             |

Load the skill that matches the task before implementing.

## Production (README)

- Two processes: Next + `collab/server.ts`
- Collab behind the same domain (WebSocket reverse proxy)
- Replace local `/uploads` with object storage (S3) in `src/app/api/upload/route.ts`
