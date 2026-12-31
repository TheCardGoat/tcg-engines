import type { CanonicalCardDefinition } from "../definition.ts";
import { friendly } from "../spiritforged-helpers.ts";

/** Spirit Wheel */
export const card: CanonicalCardDefinition = {
  id: "sfd-144-221",
  printings: ["sfd-144-221"],
  behavior: {
    effects: [],
    triggers: [
      {
        event: "target",
        scope: "friendly",
        subject: { kind: "unit", zone: "board", relation: "friendly" },
        optional: true,
        exhaust: true,
        cost: { energy: 1, power: 0, domains: [] },
        effects: [{ type: "draw", amount: 1 }],
      },
    ],
  },
};
