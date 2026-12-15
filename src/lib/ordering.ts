import { generateKeyBetween, generateNKeysBetween } from "fractional-indexing";

/** Position d'un élément inséré entre `before` et `after` (null = extrémité). */
export function positionBetween(before: string | null | undefined, after: string | null | undefined): string {
  return generateKeyBetween(before ?? null, after ?? null);
}

export function positionAfter(last: string | null | undefined): string {
  return generateKeyBetween(last ?? null, null);
}

export function positionsAfter(last: string | null | undefined, n: number): string[] {
  return generateNKeysBetween(last ?? null, null, n);
}

/** Position cible quand on déplace un élément à l'index `toIndex` d'une liste triée (élément déjà retiré). */
export function positionForIndex(sortedPositions: string[], toIndex: number): string {
  const before = toIndex > 0 ? sortedPositions[toIndex - 1] : null;
  const after = toIndex < sortedPositions.length ? sortedPositions[toIndex] : null;
  return positionBetween(before, after);
}
