import type { PropertyDef, Row } from "@/lib/database-engine";

export const props: PropertyDef[] = [
  { id: "title", name: "Nom", type: "title", config: {} },
  {
    id: "status",
    name: "Statut",
    type: "status",
    config: {
      options: [
        { id: "todo", name: "À faire", color: "gray" },
        { id: "doing", name: "En cours", color: "blue" },
        { id: "done", name: "Terminé", color: "green" },
      ],
    },
  },
  {
    id: "tags",
    name: "Étiquettes",
    type: "multi_select",
    config: {
      options: [
        { id: "web", name: "Web", color: "purple" },
        { id: "infra", name: "Infra", color: "orange" },
      ],
    },
  },
  { id: "budget", name: "Budget", type: "number", config: {} },
  { id: "due", name: "Échéance", type: "date", config: {} },
  { id: "done", name: "Fait", type: "checkbox", config: {} },
];

const row = (id: string, title: string, p: Row["properties"], position: string): Row => ({
  id,
  title,
  properties: p,
  position,
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-02T00:00:00.000Z",
});

export const rows: Row[] = [
  row(
    "a",
    "Refonte du site",
    { status: "doing", tags: ["web"], budget: 12000, due: { start: "2026-03-10" }, done: false },
    "a0",
  ),
  row(
    "b",
    "Migration Kubernetes",
    { status: "todo", tags: ["infra"], budget: 30000, due: { start: "2026-02-01" } },
    "a1",
  ),
  row("c", "Charte graphique", { status: "done", tags: [], budget: 5000, done: true }, "a2"),
  row("d", "", {}, "a3"),
];
