import { describe, expect, it } from "vitest";
import { MENTION_LIMITS, normalizeForSearch, searchMentions } from "@/lib/mentions";

const people = [
  { id: "u1", name: "Camille Demo", email: "demo@mydoc.local" },
  { id: "u2", name: "Éric Martin", email: "eric@example.test" },
  { id: "u3", name: "Marc Leroy", email: "marc@example.test" },
];
const pages = [
  { id: "p1", title: "Meeting notes" },
  { id: "p2", title: "Projects" },
  { id: "p3", title: null },
  { id: "p4", title: "Roadmap meeting" },
];

describe("@ mentions search", () => {
  it("normalizes case and accents", () => {
    expect(normalizeForSearch("  Éric ")).toBe("eric");
  });

  it("matches people by name or email, ignoring accents", () => {
    expect(searchMentions("eric", { people, pages }).people.map((p) => p.id)).toEqual(["u2"]);
    expect(searchMentions("demo@", { people, pages }).people.map((p) => p.id)).toEqual(["u1"]);
  });

  it("ranks prefix (or word-prefix) matches before substring matches", () => {
    // "mar": prefix of "Marc", word-prefix of "Éric Martin"; nothing only contains it
    expect(searchMentions("mar", { people, pages }).people.map((p) => p.id)).toEqual(["u2", "u3"]);
    // "meeting": prefix of "Meeting notes", word-prefix of "Roadmap meeting"
    expect(searchMentions("meeting", { people, pages }).pages.map((p) => p.id)).toEqual(["p1", "p4"]);
    // "ojec": substring only
    expect(searchMentions("ojec", { people, pages }).pages.map((p) => p.id)).toEqual(["p2"]);
  });

  it("excludes the current page and matches untitled pages", () => {
    const r = searchMentions("", { people, pages, currentPageId: "p1" });
    expect(r.pages.map((p) => p.id)).toEqual(["p2", "p3", "p4"]);
    expect(searchMentions("untitled", { people, pages }).pages.map((p) => p.id)).toEqual(["p3"]);
  });

  it("caps each section", () => {
    const many = Array.from({ length: 20 }, (_, i) => ({ id: `x${i}`, name: `User ${i}`, email: "" }));
    const r = searchMentions("", { people: many, pages: many.map((m) => ({ id: m.id, title: m.name })) });
    expect(r.people).toHaveLength(MENTION_LIMITS.people);
    expect(r.pages).toHaveLength(MENTION_LIMITS.pages);
  });
});
