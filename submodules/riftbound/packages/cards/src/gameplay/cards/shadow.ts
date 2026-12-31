import type { CanonicalCardDefinition } from "../definition.ts";

/** Shadow */
export const card: CanonicalCardDefinition = {
  id: "unl-194-219",
  printings: ["unl-194-219"],
  behavior: {
    effects: [],
    entersReadyIf: "sourceAtBattlefield",
    activated: [
      {
        timing: "action",
        exhaust: true,
        cost: { energy: 1, power: 1, domains: [] },
        targets: [{ kind: "unit", relation: "enemy", attacking: true, here: true }],
        effects: [{ type: "stun", to: { target: 0 } }],
      },
    ],
  },
};
