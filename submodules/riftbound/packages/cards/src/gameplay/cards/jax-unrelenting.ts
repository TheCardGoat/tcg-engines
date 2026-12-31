import type { CanonicalCardDefinition } from "../definition.ts";

/** Jax, Unrelenting */
export const card: CanonicalCardDefinition = {
  id: "sfd-119-221",
  printings: ["sfd-119-221", "sfd-119a-221"],
  behavior: {
    effects: [],
    keywords: { weaponmaster: 1 },
    triggers: [
      {
        event: "attachEquipment",
        byController: true,
        optional: true,
        cost: { energy: 1, power: 0, domains: [] },
        effects: [{ type: "draw", amount: 1 }],
      },
    ],
  },
};
