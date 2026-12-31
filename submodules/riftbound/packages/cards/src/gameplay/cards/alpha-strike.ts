import type { CanonicalCardDefinition } from "../definition.ts";
import { xp } from "../unleashed-helpers.ts";

/** Alpha Strike */
export const card: CanonicalCardDefinition = {
  id: "unl-192-219",
  printings: ["unl-192-219"],
  behavior: {
    timing: "action",
    targets: [
      { kind: "unit", relation: "friendly" },
      { kind: "unit", relation: "enemy", battlefield: true, min: 0, max: { unitDamage: 0 } },
    ],
    effects: [
      {
        type: "splitDamage",
        amount: { might: { target: 0 } },
        source: { target: 0 },
        to: { target: 1 },
      },
      {
        type: "onKill",
        to: { target: 1 },
        source: { target: 0 },
        each: true,
        ability: { effects: [xp()] },
      },
    ],
  },
};
