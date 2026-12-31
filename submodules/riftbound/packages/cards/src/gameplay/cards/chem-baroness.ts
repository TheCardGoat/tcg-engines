import type { CanonicalCardDefinition } from "../definition.ts";
import { friendly, gold } from "../spiritforged-helpers.ts";

/** Chem-Baroness */
export const card: CanonicalCardDefinition = {
  id: "sfd-201-221",
  printings: ["sfd-201-221", "sfd-249-221"],
  behavior: {
    effects: [],
    namedAddEnergy: { name: "Gold", energy: 1, withinVictory: 3 },
    triggers: [
      { event: "hold", scope: "friendly", optional: true, exhaust: true, effects: [gold()] },
    ],
  },
};
