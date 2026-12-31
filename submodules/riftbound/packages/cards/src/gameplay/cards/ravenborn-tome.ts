import type { CanonicalCardDefinition } from "../definition.ts";

/** Ravenborn Tome */
export const card: CanonicalCardDefinition = {
  id: "ogn-032-298",
  printings: ["ogn-032-298"],
  behavior: {
    effects: [],
    activated: [{ exhaust: true, effects: [{ type: "nextSpell", bonusDamage: 1 }] }],
  },
};
