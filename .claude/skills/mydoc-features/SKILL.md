---
name: mydoc-features
description: >-
  Marketplace features in mydoc (src/marketplace): add or change a feature that workspaces can enable, such as Sprints.
  Use for the marketplace page, systemKey properties, feature rules, the sprint rollover, or a new feature folder.
---

# mydoc — Marketplace features

A feature is code in this repo that a workspace owner enables from `/[workspaceId]/marketplace`.
`workspace.features` (JSON) stores what is enabled. It is the only storage: a feature adds **no table, column or
migration**. Its data is made of ordinary databases, with rules.

## Where things are

| Path                                  | Content                                                              |
| ------------------------------------- | -------------------------------------------------------------------- |
| `src/marketplace/types.ts`            | Server contract: manifest, `install`, rules                          |
| `src/marketplace/registry.server.ts`  | List of features                                                     |
| `src/marketplace/registry.client.tsx` | Interface of each feature: banner, `/` commands, "add a page" button |
| `src/marketplace/<feature>/`          | Everything specific to a feature, tests included                     |
| `src/server/features.ts`              | Calls the rules; the only way for the rest of the app to reach them  |
| `src/server/page-content.ts`          | Writes the content of a new page that embeds databases               |

ESLint rejects importing a feature from outside `src/marketplace/`, and from another feature.

## Add a feature

1. Create `src/marketplace/<key>/`. `src/marketplace/example/` is the smallest one, `sprint/` a complete one.
2. Give a `systemKey` (`<key>.<name>`) to the properties that the code relies on. Look them up by that key, never by
   name: users can rename them.
3. Write `install`, using only the transaction it receives.
4. Add the rules it needs: `readOnlyKeys`, `onCreate`, `onDuplicate`, `beforeArchive`, `beforeMove`, `onRestore`,
   `filterValues`.
5. Start each server action with `requireFeature(workspaceId, key, access)`.
6. Register it in `registry.server.ts`, and in `registry.client.tsx` if it has an interface.
7. Test the rules (`*.integration.test.ts` in the folder) and add a Playwright scenario.

## Rules to know

- Rules still apply while the feature is disabled, so that its data stays consistent. Only its actions and its
  interface go away.
- Refuse an operation with `RefusalError`. Other error messages are hidden by Next.js in production.
  An action that calls the rules wraps its body in `reportRefusal`, and the client reads the result with `orRefused`.
- `onCreate` also applies to a page moved into the database: it never arrives with a state chosen elsewhere.
- Several boards can exist in a workspace: start from a database id, never from "the" database of the workspace.
- A duplicated database loses its `systemKey`s and becomes an ordinary one.

## Sprints

- Tasks and Sprints are linked by the `sprint.tasks.sprint` relation (one sprint per task).
- The current sprint is the row whose `sprint.sprints.state` is `current`. Only `setCurrentSprint` sets it: it locks
  the Sprints database, moves the unfinished tasks, then closes the previous sprint.
- `setSprintState` plans, closes or reopens a sprint, and refuses to close one with unfinished tasks. The `State` cell
  (`cells` in `registry.client.tsx`) uses both actions; the property stays read-only for the rest of the app.
- "Unfinished" means that the status option does not have `done: true`. A task without a status is unfinished.
- An unfinished task restored after its sprint went to the trash returns to the backlog (`onRestore`). It keeps its
  sprint if that one is in the trash only because its whole database is: both come back together.
- `$current_sprint` is the filter value that follows the current sprint.
