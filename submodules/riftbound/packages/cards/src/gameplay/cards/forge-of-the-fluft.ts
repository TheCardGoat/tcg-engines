import type { CanonicalCardDefinition } from "../definition.ts";
import { friendly, attach } from "../spiritforged-helpers.ts";

/** Forge of the Fluft */
export const card: CanonicalCardDefinition = {
  id: "sfd-208-221",
  printings: ["sfd-208-221"],
  behavior: {
    effects: [],
    legendAbilities: [
      {
        exhaust: true,
        targets: [{ kind: "gear", tag: "Equipment", relation: "friendly" }, friendly],
        effects: [{ type: "attach", to: { target: 0 }, unit: { target: 1 } }],
      },
    ],
  },
};
