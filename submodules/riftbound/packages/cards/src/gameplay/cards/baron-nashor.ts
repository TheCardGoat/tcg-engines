import type { CanonicalCardDefinition } from "../definition.ts";

/** Baron Nashor */
export const card: CanonicalCardDefinition = {
  id: "unl-147-219",
  printings: ["unl-147-219", "unl-147a-219", "unl-238-219"],
  behavior: {
    effects: [],
    unitEntryBattlefield: "unl-t01",
    passive: "enemyUntargetable",
    unitAura: { other: true, might: 2 },
  },
};
