import type { CanonicalCardDefinition } from "../definition.ts";

/** Zilean, Time Mage */
export const card: CanonicalCardDefinition = {
  id: "unl-086-219",
  printings: ["unl-086-219"],
  behavior: {
    effects: [],
    unitTokenCopy: { condition: "sourceAtBattlefield", oncePerTurn: true },
  },
};
