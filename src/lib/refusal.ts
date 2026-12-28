/**
 * A refusal to explain to the user. In production, Next.js hides the message of the errors thrown by
 * server actions: `reportRefusal` returns it as a value, and `orRefused` throws it again in the browser.
 */
export class RefusalError extends Error {}

export interface Refusal {
  refused: string;
}

/** Server side: wraps the body of an action that can throw a `RefusalError`. */
export async function reportRefusal<T>(run: () => Promise<T>): Promise<T | Refusal> {
  try {
    return await run();
  } catch (e) {
    if (e instanceof RefusalError) return { refused: e.message };
    throw e;
  }
}

/** Client side: the result of the action, or an error with the reason of the refusal. */
export async function orRefused<T>(result: Promise<T | Refusal>): Promise<Exclude<T, Refusal>> {
  const value = await result;
  if (typeof value === "object" && value !== null && "refused" in value) throw new Error((value as Refusal).refused);
  return value as Exclude<T, Refusal>;
}
