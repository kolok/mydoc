---
name: mydoc-databases
description: >-
  Notion-style databases in mydoc: Drizzle/Postgres, database-engine, page properties, table/Kanban/list/gallery/calendar
  views, filters, sorts, dnd-kit. Use for DB schema, columns, cells, or view logic.
---

# mydoc — Databases & data

## Model

- Drizzle schema: `src/lib/db/schema.ts`
- A database **row** = a `page` with `parentKind = "database"`
- Values: `page.properties[propertyId]`
- 13 property types (select, status, date, person, relation, …) — see README

## Pure logic (required for algorithms)

- Engine: `src/lib/database-engine/` (filters, sorts, groups, coercion)
- **Every addition here = unit test** (vitest)

## UI & client state

- Views: `src/components/database/` (table, Kanban, list, gallery, calendar)
- Hooks: `src/hooks/use-database.ts`, `src/hooks/queries.ts` (optimistic mutations)

## Ordering & drag-and-drop

- DnD: **dnd-kit** (`@dnd-kit/core`, sortable)
- Order: **fractional-indexing** via `src/lib/ordering.ts`
- TanStack Table: in dependencies but not required for now

## Postgres & migrations

```bash
pnpm db:up              # dev 5442, test 5443
pnpm db:generate        # after schema change
pnpm db:migrate
pnpm db:seed
```

## Sidebar & pages

Page tree, favorites, trash, workspaces — components under `src/components/sidebar/`, tree DnD ordering.
