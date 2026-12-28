import "server-only";
import { example } from "./example";
import { sprint } from "./sprint";
import type { Feature } from "./types";

/** Every feature of the marketplace. The rest of the app only reaches features through this list. */
export const features: Feature[] = [
  // Off by default: the reference implementation, and Sprints until the current sprint can be changed.
  ...(process.env.MARKETPLACE_EXAMPLE === "true" ? [example, sprint] : []),
];
