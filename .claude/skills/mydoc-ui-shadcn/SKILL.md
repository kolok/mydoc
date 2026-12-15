---
name: mydoc-ui-shadcn
description: >-
  Composants UI mydoc : shadcn sur Base UI (pas Radix), composition render=, menus, formulaires.
  À utiliser pour nouveaux composants, dropdowns, dialogs ou patterns d'accessibilité Base UI.
---

# mydoc — UI (shadcn / Base UI)

## Stack UI

- **shadcn/ui** avec **@base-ui/react** — **pas Radix**
- Composants : `src/components/ui/`
- Icônes : `lucide-react`
- Thème : `next-themes`

## Patterns obligatoires

| Situation | Pattern |
|-----------|---------|
| Composition enfant | `render={<button .../>}` — **pas** `asChild` |
| Trigger qui n'est pas un `<button>` | `nativeButton={false}` |
| `DropdownMenuLabel` | Doit être dans un `DropdownMenuGroup` |

## Référence

Inspecter les composants existants dans `src/components/ui/` avant d'en ajouter (mêmes conventions de classes Tailwind, `cn()`, variants).

## Fonctionnalités page (contexte UI)

- En-tête page : icône emoji, couverture, titre, pleine largeur, fil d'Ariane
- Recherche ⌘K : `src/components/search/command-menu.tsx`
- Aperçu latéral des lignes de base : panneaux database existants