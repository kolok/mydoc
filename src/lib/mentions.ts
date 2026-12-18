/** Pure matching logic for the editor's `@` menu (people + pages of the workspace). */

export interface MentionPerson {
  id: string;
  name: string;
  email: string;
}

export interface MentionPage {
  id: string;
  title: string | null;
}

export const MENTION_LIMITS = { people: 5, pages: 10 } as const;

/** Lowercases and strips accents so "eric" matches "Éric". */
export function normalizeForSearch(s: string) {
  return s
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .trim();
}

/** Items whose text starts with the query come before those that merely contain it. */
function rank<T>(items: T[], query: string, texts: (item: T) => string[], limit: number): T[] {
  const q = normalizeForSearch(query);
  if (!q) return items.slice(0, limit);
  const scored: { item: T; score: number; index: number }[] = [];
  items.forEach((item, index) => {
    const values = texts(item).map(normalizeForSearch);
    if (values.some((v) => v.startsWith(q) || v.split(/\s+/).some((w) => w.startsWith(q)))) {
      scored.push({ item, score: 0, index });
    } else if (values.some((v) => v.includes(q))) {
      scored.push({ item, score: 1, index });
    }
  });
  return scored
    .sort((a, b) => a.score - b.score || a.index - b.index)
    .slice(0, limit)
    .map((s) => s.item);
}

export function searchMentions<P extends MentionPerson, G extends MentionPage>(
  query: string,
  data: { people: P[]; pages: G[]; currentPageId?: string; untitled?: string },
): { people: P[]; pages: G[] } {
  const untitled = data.untitled ?? "Untitled";
  return {
    people: rank(data.people, query, (p) => [p.name, p.email], MENTION_LIMITS.people),
    pages: rank(
      data.pages.filter((p) => p.id !== data.currentPageId),
      query,
      (p) => [p.title?.trim() || untitled],
      MENTION_LIMITS.pages,
    ),
  };
}
