import type { CanonicalCardDefinition } from "../definition.ts";
import { attach, equipment } from "../spiritforged-helpers.ts";

/** Akshan, Mischievous */
export const card: CanonicalCardDefinition = {
  id: "sfd-109-221",
  printings: ["sfd-109-221"],
  behavior: {
    effects: [],
    keywords: { weaponmaster: 1 },
    additionalCost: { power: 2 },
    triggers: [
      {
        event: "play",
        requiresAdditionalCost: true,
        targets: [{ kind: "gear", relation: "enemy" }],
        effects: [
          { type: "moveToBase", to: { target: 0 }, player: "self" },
          { type: "takeControl", to: { target: 0 }, untilSourceLeaves: true, remember: "stolen" },
          {
            type: "ifCard",
            to: { selected: "stolen" },
            condition: "equipment",
            effects: [{ type: "attach", to: { selected: "stolen" }, unit: "self" }],
          },
        ],
      },
    ],
  },
};
