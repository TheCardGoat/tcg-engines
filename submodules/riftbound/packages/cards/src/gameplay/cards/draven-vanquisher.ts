import type { CanonicalCardDefinition } from "../definition.ts";
import { gold } from "../spiritforged-helpers.ts";

/** Draven, Vanquisher */
export const card: CanonicalCardDefinition = {
  id: "sfd-020-221",
  printings: ["sfd-020-221", "sfd-020a-221"],
  behavior: {
    effects: [],
    triggers: [
      { event: "winCombat", effects: [gold()] },
      ...(["attack", "defend"] as const).map((event) => ({
        event,
        optional: true,
        cost: { energy: 0, power: 1, domains: ["fury"] as const },
        effects: [{ type: "modify" as const, to: "self" as const, amount: 2 }],
      })),
    ],
  },
};
