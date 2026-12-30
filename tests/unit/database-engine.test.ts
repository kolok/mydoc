import { describe, expect, it } from "vitest";
import {
  applyView,
  coerceValue,
  defaultStatusOptions,
  filterRows,
  groupRows,
  mergeConfig,
  NO_VALUE,
  prefillFromFilters,
  sanitizeProperties,
  sortRows,
  valueForGroup,
  visibleProperties,
  type Filter,
  type PropertyDef,
  type Row,
} from "@/lib/database-engine";
import { props, rows } from "./fixtures";

const p = (id: string) => props.find((x) => x.id === id)!;
const ids = (r: { id: string }[]) => r.map((x) => x.id);

describe("filters", () => {
  it("text: contains, case insensitive", () => {
    expect(
      ids(filterRows(rows, [{ id: "1", propertyId: "title", operator: "contains", value: "SITE" }], props)),
    ).toEqual(["a"]);
  });
  it("status: is / is not", () => {
    expect(
      ids(filterRows(rows, [{ id: "1", propertyId: "status", operator: "equals", value: "todo" }], props)),
    ).toEqual(["b"]);
    expect(
      ids(filterRows(rows, [{ id: "1", propertyId: "status", operator: "not_equals", value: "todo" }], props)),
    ).toEqual(["a", "c", "d"]);
  });
  it("multi-select: contains", () => {
    expect(
      ids(filterRows(rows, [{ id: "1", propertyId: "tags", operator: "contains", value: "infra" }], props)),
    ).toEqual(["b"]);
  });
  it("number: comparisons", () => {
    expect(ids(filterRows(rows, [{ id: "1", propertyId: "budget", operator: "gte", value: 12000 }], props))).toEqual([
      "a",
      "b",
    ]);
  });
  it("date: before / after", () => {
    expect(
      ids(filterRows(rows, [{ id: "1", propertyId: "due", operator: "before", value: "2026-03-01" }], props)),
    ).toEqual(["b"]);
    expect(
      ids(filterRows(rows, [{ id: "1", propertyId: "due", operator: "after", value: "2026-03-01" }], props)),
    ).toEqual(["a"]);
  });
  it("empty / not empty, checked box", () => {
    expect(ids(filterRows(rows, [{ id: "1", propertyId: "due", operator: "is_empty" }], props))).toEqual(["c", "d"]);
    expect(ids(filterRows(rows, [{ id: "1", propertyId: "done", operator: "is_checked" }], props))).toEqual(["c"]);
  });
  it("a filter without a value does not restrict", () => {
    expect(filterRows(rows, [{ id: "1", propertyId: "title", operator: "contains", value: "" }], props)).toHaveLength(
      4,
    );
  });
  it("combines filters with AND + full-text search (including option labels)", () => {
    expect(ids(filterRows(rows, [], props, "in progress"))).toEqual(["a"]);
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

describe("sorts", () => {
  it("descending numbers, empties last", () => {
    expect(ids(sortRows(rows, [{ propertyId: "budget", direction: "desc" }], props))).toEqual(["b", "a", "c", "d"]);
  });
  it("status follows option order", () => {
    expect(ids(sortRows(rows, [{ propertyId: "status", direction: "asc" }], props))).toEqual(["b", "a", "c", "d"]);
  });
  it("no sort: manual order (position)", () => {
    expect(ids(sortRows([...rows].reverse(), [], props))).toEqual(["a", "b", "c", "d"]);
  });
  it("multi-criteria", () => {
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

describe("grouping", () => {
  it("groups in option order, with « No value »", () => {
    const g = groupRows(rows, p("status"));
    expect(g.map((x) => x.key)).toEqual([NO_VALUE, "todo", "doing", "done"]);
    expect(ids(g[0].rows)).toEqual(["d"]);
  });
  it("multi-select: a row can appear in multiple groups", () => {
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

describe("views and conversions", () => {
  it("applyView chains filters and sorts", () => {
    const out = applyView(rows, props, {
      filters: [{ id: "1", propertyId: "budget", operator: "is_not_empty" }],
      sorts: [{ propertyId: "budget", direction: "asc" }],
    });
    expect(ids(out)).toEqual(["c", "a", "b"]);
  });
  it("visible properties: title first, order and visibility respected", () => {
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

describe("relations", () => {
  const sprint: PropertyDef = {
    id: "sprint",
    name: "Sprint",
    type: "relation",
    config: { relationDatabaseId: "db", relationLimit: 1 },
  };
  const many: PropertyDef = { ...sprint, id: "many", config: { relationDatabaseId: "db" } };
  const linked = (id: string, sprints: string[] | null): Row => ({
    ...rows[0],
    id,
    properties: { sprint: sprints },
  });
  const tasks = [linked("t1", ["s1"]), linked("t2", ["s2"]), linked("t3", null)];
  const current = (value: string | null) => ({ $current: { label: "Current", value } });
  const filter = (operator: Filter["operator"], value: string | null): Filter[] => [
    { id: "1", propertyId: "sprint", operator, value },
  ];

  it("limits a relation to one row, only when configured", () => {
    expect(coerceValue(["a", "b"], sprint)).toEqual(["a"]);
    expect(coerceValue(["a", "b"], many)).toEqual(["a", "b"]);
    expect(coerceValue([], sprint)).toEqual([]);
  });
  it("resolves a dynamic filter value", () => {
    expect(ids(filterRows(tasks, filter("contains", "$current"), [sprint], "", current("s1")))).toEqual(["t1"]);
    expect(ids(filterRows(tasks, filter("not_contains", "$current"), [sprint], "", current("s1")))).toEqual([
      "t2",
      "t3",
    ]);
  });
  it("shows nothing when the dynamic value is empty or unknown", () => {
    expect(filterRows(tasks, filter("contains", "$current"), [sprint], "", current(null))).toEqual([]);
    expect(filterRows(tasks, filter("contains", "$current"), [sprint])).toEqual([]);
    expect(filterRows(tasks, filter("contains", "$toString"), [sprint], "", current("s1"))).toEqual([]);
  });
  it("applyView passes the dynamic values on to the filters", () => {
    const config = { filters: filter("contains", "$current") };
    expect(ids(applyView(tasks, [sprint], config, "", current("s2")))).toEqual(["t2"]);
  });
  it("rejects a relation value that is not a list", () => {
    expect(coerceValue("a", sprint)).toBeNull();
    expect(coerceValue(null, sprint)).toBeNull();
  });
  it("leaves a text filter starting with $ alone", () => {
    const priced = [{ ...rows[0], title: "$current price" }];
    const f: Filter[] = [{ id: "1", propertyId: "title", operator: "contains", value: "$current" }];
    expect(filterRows(priced, f, props, "", current("s1"))).toHaveLength(1);
  });
  it("prefills a new row from the view filters", () => {
    const all = [...props, sprint, many];
    expect(prefillFromFilters(filter("contains", "$current"), all, current("s1"))).toEqual({ sprint: ["s1"] });
    expect(prefillFromFilters(filter("contains", "$current"), all, current(null))).toEqual({});
    expect(prefillFromFilters(filter("not_contains", "s1"), all)).toEqual({});
    const status: Filter = { id: "2", propertyId: "status", operator: "equals", value: "todo" };
    const title: Filter = { id: "3", propertyId: "title", operator: "equals", value: "x" };
    expect(prefillFromFilters([status, title], all)).toEqual({ status: "todo" });
    const both = ["a", "b"].map((value): Filter => ({ id: value, propertyId: "many", operator: "contains", value }));
    expect(prefillFromFilters(both, all)).toEqual({ many: ["a", "b"] });
    const limited = both.map((f): Filter => ({ ...f, propertyId: "sprint" }));
    expect(prefillFromFilters(limited, all)).toEqual({ sprint: ["a"] });
    expect(prefillFromFilters([{ ...status, propertyId: "deleted" }], all)).toEqual({});
  });
});

describe("server-managed settings", () => {
  it("mergeConfig keeps managed fields and ignores those sent by a client", () => {
    const stored = { systemKey: "sprint.tasks.sprint", relationLimit: 1, relationDatabaseId: "db" } as const;
    expect(mergeConfig(stored, { relationDatabaseId: "other" })).toEqual(stored);
    expect(mergeConfig({}, { systemKey: "forged", relationLimit: 1, relationDatabaseId: "other" })).toEqual({
      relationDatabaseId: "other",
    });
  });
  it("mergeConfig keeps the done options sent by a client", () => {
    const options = [{ id: "x", name: "Cancelled", color: "red" as const, done: true }];
    expect(mergeConfig({ systemKey: "sprint.tasks.status", options: [] }, { options })).toEqual({
      systemKey: "sprint.tasks.status",
      options,
    });
  });
  it("sanitizeProperties drops unknown and computed properties and normalizes values", () => {
    expect(sanitizeProperties({ title: "x", nope: 1, status: "unknown", budget: "12,5" }, props)).toEqual({
      status: null,
      budget: 12.5,
    });
  });
  it("only « Done » counts as done by default", () => {
    expect(
      defaultStatusOptions()
        .filter((o) => o.done)
        .map((o) => o.id),
    ).toEqual(["done"]);
  });
});
