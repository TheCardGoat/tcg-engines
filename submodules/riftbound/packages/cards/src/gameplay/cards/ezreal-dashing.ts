import type { CanonicalCardDefinition } from "../definition.ts";

/** Ezreal, Dashing */
export const card: CanonicalCardDefinition = {
  id: "sfd-082-221",
  printings: ["rad-180-167", "sfd-082-221", "sfd-082a-221"],
  behavior: {
    effects: [],
    passive: "noCombatDamage",
    triggers: (["attack", "defend"] as const).map((event) => ({
      event,
      targets: [{ kind: "unit", relation: "enemy", here: true }],
      effects: [{ type: "damage", amount: { might: "self" }, to: { target: 0 } }],
    })),
    activated: [
      {
        timing: "action",
        cost: { energy: 0, power: 1, domains: ["mind"] },
        effects: [{ type: "moveToBase", to: "self" }],
      },
    ],
  },
};
