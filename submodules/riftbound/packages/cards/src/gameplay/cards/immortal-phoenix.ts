import type { CanonicalCardDefinition } from "../definition.ts";
import { unit, friendly, spell, keywords } from "../behaviors-helpers.ts";

/** Immortal Phoenix */
export const card: CanonicalCardDefinition = {
  id: "ogn-037-298",
  printings: ["ogn-037-298"],
  behavior: {
    effects: [],
    keywords: { assault: 2 },
    triggers: [
      {
        event: "kill",
        scope: "friendly",
        activeZone: "trash",
        cause: "spell",
        subject: { kind: "unit" },
        optional: true,
        cost: { energy: 1, power: 1, domains: ["fury"] },
        effects: [{ type: "playCard", to: { selfIn: "trash" }, ignoreCost: "base" }],
      },
    ],
  },
};
