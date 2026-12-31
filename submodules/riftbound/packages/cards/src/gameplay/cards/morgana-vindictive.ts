import type { CanonicalCardDefinition } from "../definition.ts";

/** Morgana, Vindictive */
export const card: CanonicalCardDefinition = {
  id: "ven-017-166",
  printings: ["ven-017-166", "ven-186-166"],
  behavior: {
    effects: [],
    keywords: { ambush: 1 },
    triggers: [
      {
        event: "play",
        targets: [{ kind: "unit" }],
        effects: [{ type: "damage", amount: { markedDamage: { target: 0 } }, to: { target: 0 } }],
      },
    ],
  },
};
