import type { CanonicalCardDefinition } from "../definition.ts";

/** Curator of the Sands */
export const card: CanonicalCardDefinition = {
  id: "ven-145-166",
  printings: ["ven-145-166", "ven-192-166", "ven-192-star-166"],
  behavior: {
    effects: [],
    triggers: [
      {
        event: "play",
        scope: "friendly",
        subject: { kinds: ["unit", "gear"] },
        minimumBaseEnergy: 7,
        optional: true,
        exhaust: true,
        targets: [{ kind: "rune", relation: "friendly", min: 0, max: 2 }],
        effects: [{ type: "ready", to: { target: 0 } }],
      },
      {
        event: "useAbility",
        scope: "friendly",
        minimumBaseEnergy: 7,
        optional: true,
        exhaust: true,
        targets: [{ kind: "rune", relation: "friendly", min: 0, max: 2 }],
        effects: [{ type: "ready", to: { target: 0 } }],
      },
    ],
  },
};
