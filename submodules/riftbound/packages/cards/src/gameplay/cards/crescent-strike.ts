import type { CanonicalCardDefinition } from "../definition.ts";

/** Crescent Strike */
export const card: CanonicalCardDefinition = {
  id: "unl-072-219",
  printings: ["unl-072-219"],
  behavior: {
    timing: "action",
    targets: [{ kind: "battlefield" }, { kind: "unit", relation: "enemy", atBattlefieldTarget: 0 }],
    effects: [
      {
        type: "damageTogether",
        groups: [
          { amount: 4, to: { target: 1 } },
          { amount: 1, to: { atBattlefield: 0, relation: "enemy", exceptTarget: 1 } },
        ],
      },
    ],
  },
};
