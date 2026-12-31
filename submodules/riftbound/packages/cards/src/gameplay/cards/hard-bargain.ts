import type { CanonicalCardDefinition } from "../definition.ts";
import { repeat } from "../spiritforged-helpers.ts";

/** Hard Bargain */
export const card: CanonicalCardDefinition = {
  id: "sfd-136-221",
  printings: ["sfd-136-221"],
  behavior: {
    timing: "reaction",
    repeat: repeat(2),
    targets: [{ kind: "spell" }],
    effects: [
      {
        type: "payCost",
        player: { controllerOf: 0 },
        cost: { energy: 2, power: 0, domains: [] },
        effects: [],
        otherwise: [{ type: "counter", to: { target: 0 } }],
      },
    ],
  },
};
