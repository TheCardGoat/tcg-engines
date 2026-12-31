import type { CanonicalCardDefinition } from "../definition.ts";
import { friendly, attach } from "../spiritforged-helpers.ts";

/** Grandmaster at Arms */
export const card: CanonicalCardDefinition = {
  id: "sfd-193-221",
  printings: ["sfd-193-221", "sfd-245-221"],
  behavior: {
    effects: [],
    activated: [
      {
        exhaust: true,
        cost: { energy: 1, power: 0, domains: [] },
        targets: [
          { kind: "gear", tag: "Equipment", relation: "friendly", attached: false },
          friendly,
        ],
        effects: [{ type: "attach", to: { target: 0 }, unit: { target: 1 } }],
      },
      {
        exhaust: true,
        targets: [
          { kind: "gear", tag: "Equipment", relation: "friendly", attached: true },
          friendly,
        ],
        effects: [{ type: "attach", to: { target: 0 }, unit: { target: 1 } }],
      },
    ],
  },
};
