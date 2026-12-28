import "server-only";
import { example } from "./example";
import type { Feature } from "./types";

/** Every feature of the marketplace. The rest of the app only reaches features through this list. */
export const features: Feature[] = [
  // Reference implementation, used by the E2E tests and off by default.
  ...(process.env.MARKETPLACE_EXAMPLE === "true" ? [example] : []),
];
