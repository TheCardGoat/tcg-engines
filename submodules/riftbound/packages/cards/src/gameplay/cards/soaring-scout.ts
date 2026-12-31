import type { CanonicalCardDefinition } from "../definition.ts";
import { channel, deathknell } from "../behaviors-helpers.ts";

/** Soaring Scout */
export const card: CanonicalCardDefinition = {
  id: "ogn-216-298",
  printings: ["ogn-216-298"],
  behavior: deathknell([{ type: "channel", amount: 1, exhausted: true }]),
};
