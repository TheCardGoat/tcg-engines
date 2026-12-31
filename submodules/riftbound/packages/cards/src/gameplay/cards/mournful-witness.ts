import type { CanonicalCardDefinition } from "../definition.ts";

/** Mournful Witness */
export const card: CanonicalCardDefinition = {
  id: "ven-028-166",
  printings: ["ven-028-166"],
  behavior: {
    effects: [],
    triggers: [{ event: "combatEnd", effects: [{ type: "empower", to: "self" }] }],
    empoweredBonus: { might: 2 },
  },
};
