import { describe, expect, it } from "vitest";
import {
  applyView,
  coerceValue,
  filterRows,
  groupRows,
  NO_VALUE,
  sortRows,
  valueForGroup,
  visibleProperties,
} from "@/lib/database-engine";
import { props, rows } from "./fixtures";

const p = (id: string) => props.find((x) => x.id === id)!;
const ids = (r: { id: string }[]) => r.map((x) => x.id);

describe("filtres", () => {
  it("texte : contient, insensible à la casse", () => {
    expect(
      ids(filterRows(rows, [{ id: "1", propertyId: "title", operator: "contains", value: "SITE" }], props)),
    ).toEqual(["a"]);
  });
  it("statut : est / n'est pas", () => {
    expect(
      ids(filterRows(rows, [{ id: "1", propertyId: "status", operator: "equals", value: "todo" }], props)),
    ).toEqual(["b"]);
    expect(
      ids(filterRows(rows, [{ id: "1", propertyId: "status", operator: "not_equals", value: "todo" }], props)),
    ).toEqual(["a", "c", "d"]);
  });
  it("multi-select : contient", () => {
    expect(
      ids(filterRows(rows, [{ id: "1", propertyId: "tags", operator: "contains", value: "infra" }], props)),
    ).toEqual(["b"]);
  });
  it("nombre : comparaisons", () => {
    expect(ids(filterRows(rows, [{ id: "1", propertyId: "budget", operator: "gte", value: 12000 }], props))).toEqual([
      "a",
      "b",
    ]);
  });
  it("date : avant / après", () => {
    expect(
      ids(filterRows(rows, [{ id: "1", propertyId: "due", operator: "before", value: "2026-03-01" }], props)),
    ).toEqual(["b"]);
    expect(
      ids(filterRows(rows, [{ id: "1", propertyId: "due", operator: "after", value: "2026-03-01" }], props)),
    ).toEqual(["a"]);
  });
  it("vide / non vide, case cochée", () => {
    expect(ids(filterRows(rows, [{ id: "1", propertyId: "due", operator: "is_empty" }], props))).toEqual(["c", "d"]);
    expect(ids(filterRows(rows, [{ id: "1", propertyId: "done", operator: "is_checked" }], props))).toEqual(["c"]);
  });
  it("un filtre sans valeur ne restreint rien", () => {
    expect(filterRows(rows, [{ id: "1", propertyId: "title", operator: "contains", value: "" }], props)).toHaveLength(
      4,
    );
  });
  it("combine les filtres en ET + recherche plein texte (y compris libellés d'options)", () => {
    expect(ids(filterRows(rows, [], props, "en cours"))).toEqual(["a"]);
    expect(
      ids(
        filterRows(
          rows,
          [
            { id: "1", propertyId: "budget", operator: "gt", value: 1000 },
            { id: "2", propertyId: "status", operator: "not_equals", value: "done" },
          ],
          props,
        ),
      ),
    ).toEqual(["a", "b"]);
  });
});

describe("tris", () => {
  it("nombre décroissant, vides à la fin", () => {
    expect(ids(sortRows(rows, [{ propertyId: "budget", direction: "desc" }], props))).toEqual(["b", "a", "c", "d"]);
  });
  it("statut selon l'ordre des options", () => {
    expect(ids(sortRows(rows, [{ propertyId: "status", direction: "asc" }], props))).toEqual(["b", "a", "c", "d"]);
  });
  it("sans tri : ordre manuel (position)", () => {
    expect(ids(sortRows([...rows].reverse(), [], props))).toEqual(["a", "b", "c", "d"]);
  });
  it("multi-critères", () => {
    expect(
      ids(
        sortRows(
          rows,
          [
            { propertyId: "done", direction: "desc" },
            { propertyId: "title", direction: "asc" },
          ],
          props,
        ),
      ),
    ).toEqual(["c", "b", "a", "d"]);
  });
});

describe("groupement", () => {
  it("groupes dans l'ordre des options, avec « Sans valeur »", () => {
    const g = groupRows(rows, p("status"));
    expect(g.map((x) => x.key)).toEqual([NO_VALUE, "todo", "doing", "done"]);
    expect(ids(g[0].rows)).toEqual(["d"]);
  });
  it("multi-select : une ligne peut apparaître dans plusieurs groupes", () => {
    const g = groupRows(rows, p("tags"));
    expect(ids(g.find((x) => x.key === NO_VALUE)!.rows)).toEqual(["c", "d"]);
  });
  it("valeur d'un groupe pour le drag & drop", () => {
    expect(valueForGroup(p("status"), "done")).toBe("done");
    expect(valueForGroup(p("status"), NO_VALUE)).toBeNull();
    expect(valueForGroup(p("tags"), "web")).toEqual(["web"]);
    expect(valueForGroup(p("done"), "true")).toBe(true);
  });
});

describe("vues et conversions", () => {
  it("applyView enchaîne filtres et tris", () => {
    const out = applyView(rows, props, {
      filters: [{ id: "1", propertyId: "budget", operator: "is_not_empty" }],
      sorts: [{ propertyId: "budget", direction: "asc" }],
    });
    expect(ids(out)).toEqual(["c", "a", "b"]);
  });
  it("propriétés visibles : titre en premier, ordre et masquage respectés", () => {
    const v = visibleProperties(props, { propertyOrder: ["budget", "status"], hiddenProperties: ["tags", "title"] });
    expect(v.map((x) => x.id)).toEqual(["title", "budget", "status", "due", "done"]);
  });
  it("coerceValue lors d'un changement de type", () => {
    expect(coerceValue("12,5", { ...p("budget") })).toBe(12.5);
    expect(coerceValue("abc", { ...p("budget") })).toBeNull();
    expect(coerceValue("oui", p("done"))).toBe(true);
    expect(coerceValue("2026-05-01T10:00", p("due"))).toEqual({ start: "2026-05-01" });
    expect(coerceValue("unknown", p("status"))).toBeNull();
    expect(coerceValue(["web", "nope"], p("tags"))).toEqual(["web"]);
  });
});
