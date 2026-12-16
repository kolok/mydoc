---
name: mydoc-ui-shadcn
description: >-
  mydoc UI components: shadcn on Base UI (not Radix), render= composition, menus, forms. Use for new components,
  dropdowns, dialogs, or Base UI accessibility patterns.
---

# mydoc — UI (shadcn / Base UI)

## UI stack

- **shadcn/ui** with **@base-ui/react** — **not Radix**
- Components: `src/components/ui/`
- Icons: `lucide-react`
- Theme: `next-themes`

**Copy:** All user-visible strings are **English**.

## Required patterns

| Situation                        | Pattern                                      |
| -------------------------------- | -------------------------------------------- |
| Child composition                | `render={<button .../>}` — **not** `asChild` |
| Trigger that is not a `<button>` | `nativeButton={false}`                       |
| `DropdownMenuLabel`              | Must be inside a `DropdownMenuGroup`         |

## Reference

Inspect existing components in `src/components/ui/` before adding new ones (same Tailwind `cn()` / variant conventions).

## Page UI context

- Page header: emoji icon, cover, title, full width, breadcrumbs
- ⌘K search: `src/components/search/command-menu.tsx`
- Database row side peek: existing database panels
