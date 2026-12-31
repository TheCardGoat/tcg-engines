import type { CanonicalCardDefinition } from "../definition.ts";
import { draw, deathknell } from "../behaviors-helpers.ts";

/** Watchful Sentry */
export const card: CanonicalCardDefinition = {
  id: "ogn-096-298",
  printings: ["ogn-096-298"],
  behavior: deathknell([draw()]),
};
