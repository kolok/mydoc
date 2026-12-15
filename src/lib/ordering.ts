import { generateKeyBetween, generateNKeysBetween } from "fractional-indexing";

/** Position for an item between `before` and `after` (null = end). */
export function positionBetween(before: string | null | undefined, after: string | null | undefined): string {
  return generateKeyBetween(before ?? null, after ?? null);
}

export function positionAfter(last: string | null | undefined): string {
  return generateKeyBetween(last ?? null, null);
}

export function positionsAfter(last: string | null | undefined, n: number): string[] {
  return generateNKeysBetween(last ?? null, null, n);
}

/** Target position when moving an item to index `toIndex` in a sorted list (item already removed). */
export function positionForIndex(sortedPositions: string[], toIndex: number): string {
  const before = toIndex > 0 ? sortedPositions[toIndex - 1] : null;
  const after = toIndex < sortedPositions.length ? sortedPositions[toIndex] : null;
  return positionBetween(before, after);
}
