import type { CanonicalCardDefinition } from "../definition.ts";

/** Yone, Blademaster */
export const card: CanonicalCardDefinition = {
  id: "sfd-116-221",
  printings: ["rad-181-167", "sfd-116-221", "sfd-233-221", "sfd-233-star-221"],
  behavior: {
    effects: [],
    keywords: { weaponmaster: 1 },
    triggers: [
      {
        event: "conquer",
        condition: "conquerUncontrolled",
        targets: [{ kind: "unit", relation: "enemy", base: true }],
        effects: [{ type: "damage", amount: { might: "self" }, to: { target: 0 } }],
      },
    ],
  },
};
