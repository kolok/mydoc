import { describe, expect, it } from "vitest";
import { describeChange, whyKeep } from "../messages";

describe("describeChange", () => {
  it("announces what moves and what stays", () => {
    expect(describeChange({ moving: 5, staying: 1 }, "Sprint 12", "Sprint 13")).toBe(
      "5 unfinished tasks will move to Sprint 13. 1 done task will stay in Sprint 12. Sprint 12 will be closed.",
    );
    expect(describeChange({ moving: 0, staying: 0 }, "Sprint 12", "Sprint 13")).toBe(
      "No task to move. Sprint 12 will be closed.",
    );
  });
  it("leaves out the done tasks when there are none", () => {
    expect(describeChange({ moving: 1, staying: 0 }, "Sprint 12", "Sprint 13")).toBe(
      "1 unfinished task will move to Sprint 13. Sprint 12 will be closed.",
    );
  });
  it("has nothing to move for the first sprint", () => {
    expect(describeChange({ moving: 0, staying: 0 }, undefined, "Sprint 1")).toBe(
      "Sprint 1 becomes the current sprint. No task is moved.",
    );
  });
});

describe("whyKeep", () => {
  it("protects the current sprint and those with unfinished tasks", () => {
    expect(whyKeep("S1", true, 0)).toMatch(/“S1” is the current sprint/);
    expect(whyKeep("", false, 1)).toMatch(/“Untitled” still has 1 unfinished task\./);
    expect(whyKeep("S1", false, 2)).toMatch(/still has 2 unfinished tasks\./);
    expect(whyKeep("S1", false, 0)).toBeNull();
  });
});
