const tasks = (n: number, kind: string) => `${n} ${kind} task${n === 1 ? "" : "s"}`;

/** Sentence that announces the effect of a change of current sprint. */
export function describeChange(
  { moving, staying }: { moving: number; staying: number },
  currentTitle: string | undefined,
  nextTitle: string,
): string {
  if (!currentTitle) return `${nextTitle} becomes the current sprint. No task is moved.`;
  const parts = [
    moving ? `${tasks(moving, "unfinished")} will move to ${nextTitle}.` : "No task to move.",
    staying ? `${tasks(staying, "done")} will stay in ${currentTitle}.` : "",
    `${currentTitle} will be closed.`,
  ];
  return parts.filter(Boolean).join(" ");
}

/** Reason why a sprint cannot leave its database, or be closed, if any. */
export function whyKeep(title: string, isCurrent: boolean, unfinished: number): string | null {
  const name = `“${title || "Untitled"}”`;
  if (isCurrent) return `${name} is the current sprint. Choose another one first.`;
  if (unfinished)
    return `${name} still has ${tasks(unfinished, "unfinished")}. Move them to another sprint or to the backlog first.`;
  return null;
}
