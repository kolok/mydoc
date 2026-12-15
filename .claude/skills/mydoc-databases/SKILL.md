---
name: mydoc-databases
description: >-
  Bases de données style Notion dans mydoc : Drizzle/Postgres, database-engine, propriétés de page,
  vues tableau/Kanban/liste/galerie/calendrier, filtres, tris, dnd-kit. À utiliser pour schéma DB,
  colonnes, cellules ou logique de vue.
---

# mydoc — Bases de données & données

## Modèle

- Schéma Drizzle : `src/lib/db/schema.ts`
- Une **ligne** de base = une `page` avec `parentKind = "database"`
- Valeurs : `page.properties[propertyId]`
- 13 types de propriétés (select, statut, date, personne, relation, …) — README

## Logique pure (obligatoire pour les algorithmes)

- Moteur : `src/lib/database-engine/` (filtres, tris, groupes, conversions)
- **Tout ajout ici = test unitaire** (vitest)

## UI & état client

- Vues : `src/components/database/` (tableau, Kanban, liste, galerie, calendrier)
- Hooks : `src/hooks/use-database.ts`, `src/hooks/queries.ts` (mutations optimistes)

## Ordre & glisser-déposer

- DnD : **dnd-kit** (`@dnd-kit/core`, sortable)
- Ordre : **fractional-indexing** via `src/lib/ordering.ts`
- TanStack Table : présent en dépendance mais pas requis pour l'instant

## Postgres & migrations

```bash
pnpm db:up              # dev 5442, test 5443
pnpm db:generate        # après modif schema
pnpm db:migrate
pnpm db:seed
```

## Sidebar & pages

Arbre de pages, favoris, corbeille, espaces de travail — composants sous `src/components/sidebar/`, ordre DnD dans l'arbre.