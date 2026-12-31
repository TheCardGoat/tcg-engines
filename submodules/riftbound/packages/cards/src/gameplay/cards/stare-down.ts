import type { CanonicalCardDefinition } from "../definition.ts";
import { xp } from "../unleashed-helpers.ts";

/** Stare Down */
export const card: CanonicalCardDefinition = {
  id: "unl-107-219",
  printings: ["unl-107-219"],
  behavior: {
    targets: [{ kind: "unit", relation: "friendly" }, { kind: "battlefield" }],
    effects: [
      { type: "moveToBase", to: { atBattlefield: 1, relation: "enemy", lessMightThanTarget: 0 } },
      xp(),
    ],
  },
};
