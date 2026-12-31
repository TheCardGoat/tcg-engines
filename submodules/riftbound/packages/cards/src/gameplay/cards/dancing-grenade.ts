import type { CanonicalCardDefinition } from "../definition.ts";

/** Dancing Grenade */
export const card: CanonicalCardDefinition = {
  id: "unl-020-219",
  printings: ["unl-020-219"],
  behavior: {
    targets: [{ kind: "unit" }],
    effects: [
      { type: "damage", amount: 2, bonusDamage: { priorReplayDamage: true }, to: { target: 0 } },
      {
        type: "replaySpell",
        to: { target: 0 },
        optional: true,
        cost: { energy: 0, power: 1, domains: [] },
      },
    ],
  },
};
