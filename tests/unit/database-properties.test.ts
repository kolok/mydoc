import { describe, expect, it } from "vitest";
import { applyDrop, copyPropertyName, dropTarget, insertAfter, toggleHidden } from "@/lib/database-engine";

describe("property helpers", () => {
  it("names a duplicated property without clashing", () => {
    expect(copyPropertyName("Status", ["Status"])).toBe("Status (copy)");
    expect(copyPropertyName("Status", ["Status", "Status (copy)"])).toBe("Status (copy 2)");
    expect(copyPropertyName("Status", ["Status (copy)", "Status (copy 2)"])).toBe("Status (copy 3)");
  });

  it("toggles a hidden property", () => {
    expect(toggleHidden(undefined, "a")).toEqual(["a"]);
    expect(toggleHidden(["a", "b"], "a")).toEqual(["b"]);
    expect(toggleHidden(["b"], "a")).toEqual(["b", "a"]);
  });

  it("inserts an id after another in an order list", () => {
    expect(insertAfter(["a", "b", "c"], "a", "x")).toEqual(["a", "x", "b", "c"]);
    expect(insertAfter(["a", "b"], "z", "x")).toEqual(["a", "b", "x"]);
    expect(insertAfter(["x", "a", "b"], "b", "x")).toEqual(["a", "b", "x"]);
  });

  it("computes the drop target of a sortable list", () => {
    const ids = ["a", "b", "c", "d"];
    expect(dropTarget(ids, "a", "c")).toEqual({ afterId: "c" });
    expect(dropTarget(ids, "d", "b")).toEqual({ beforeId: "b" });
    expect(dropTarget(ids, "b", "b")).toBeNull();
    expect(dropTarget(ids, "z", "b")).toBeNull();
  });

  it("applies a drop to a list", () => {
    const items = ["a", "b", "c", "d"].map((id) => ({ id }));
    const order = (x: { id: string }[]) => x.map((i) => i.id).join("");
    expect(order(applyDrop(items, "a", { afterId: "c" }))).toBe("bcad");
    expect(order(applyDrop(items, "d", { beforeId: "b" }))).toBe("adbc");
    expect(order(applyDrop(items, "b", {}))).toBe("acdb");
    expect(order(applyDrop(items, "z", { afterId: "a" }))).toBe("abcd");
  });
});
