import type { CanonicalCardDefinition } from "../definition.ts";
import { gold } from "../spiritforged-helpers.ts";

/** Pickpocket */
export const card: CanonicalCardDefinition = {
  id: "sfd-074-221",
  printings: ["sfd-074-221"],
  behavior: {
    effects: [],
    triggers: [
      {
        event: "play",
        optional: true,
        targets: [{ kind: "gear", maxEnergy: 1 }],
        effects: [{ type: "kill", to: { target: 0 }, ifKilled: [gold()] }],
      },
    ],
  },
};
