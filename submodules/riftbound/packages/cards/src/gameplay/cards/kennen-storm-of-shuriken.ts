import type { CanonicalCardDefinition } from "../definition.ts";

/** Kennen, Storm of Shuriken */
export const card: CanonicalCardDefinition = {
  id: "ven-113-166",
  printings: ["ven-113-166", "ven-113a-166"],
  behavior: {
    effects: [],
    triggers: [
      { event: "play", effects: [{ type: "burn", amount: 2 }] },
      {
        event: "conquer",
        targets: [{ kind: "spell", zone: "trash", owner: "self" }],
        effects: [{ type: "grantFlow", to: { target: 0 }, cost: "printed" }],
      },
    ],
  },
};
