---
name: mydoc-testing
description: >-
  mydoc tests and agent harness: pnpm verify, Vitest (database-engine), Playwright E2E two browsers,
  createVia/dragTo helpers. Use before finishing UI work or after behavior changes.
---

# mydoc — Tests & agent harness

## Standard verification

```bash
make check        # same as pnpm verify (CI uses make targets)
pnpm verify       # typecheck + format:check + lint + vitest
make fix          # prettier --write + eslint --fix
pnpm test:integration  # server actions against the test Postgres (5443), wiped on each run
pnpm test:e2e     # Playwright (ports 3200/3201, mocked ProConnect)
```

Husky **pre-commit** runs `lint-staged` (prettier + eslint --fix on staged files).

The `Stop` hook (`.claude/settings.json`) requires green `pnpm verify` before the agent finishes.

## E2E rules

- New **visible** feature ⇒ scenario in `tests/e2e/`
- Use existing `data-testid` values
- Helpers: `tests/e2e/helpers.ts`

| Helper                     | Usage                                    |
| -------------------------- | ---------------------------------------- |
| `createVia(page, trigger)` | Create flow that navigates to a new page |
| `dragTo(page, from, to)`   | dnd-kit DnD (real mouse moves)           |
| `newPage`, `openPage`      | Tree / titles                            |
| `waitEditorSynced`         | Editor collab ready                      |

E2E assertions should use **English** UI labels (matching seed and copy).

## Unit tests

- Primary target: `src/lib/database-engine/**/*.test.ts` (or co-located)
- Run: `pnpm test` / `pnpm test:watch`

## Post-edit

`PostToolUse` hook: prettier + eslint --fix on each edited file. Editor: `.vscode/settings.json` (format on save).

## Before marking UI work done

Run `pnpm test:e2e` (see `CLAUDE.md`).
