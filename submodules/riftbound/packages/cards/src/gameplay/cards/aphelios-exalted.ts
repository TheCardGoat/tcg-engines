import type { CanonicalCardDefinition } from "../definition.ts";
import { friendly } from "../spiritforged-helpers.ts";

/** Aphelios, Exalted */
export const card: CanonicalCardDefinition = {
  id: "sfd-049-221",
  printings: ["rad-179-167", "sfd-049-221", "sfd-224-221", "sfd-224-star-221"],
  behavior: {
    effects: [],
    triggers: [
      {
        event: "attachEquipment",
        byController: true,
        modesOncePerTurn: true,
        effects: [],
        modes: [
          {
            label: "Ready 2 runes",
            targets: [{ kind: "rune", min: 2, max: 2 }],
            effects: [{ type: "ready", to: { target: 0 } }],
          },
          {
            label: "Channel 1 rune exhausted",
            effects: [{ type: "channel", amount: 1, exhausted: true }],
          },
          {
            label: "Buff a friendly unit",
            targets: [friendly],
            effects: [{ type: "buff", to: { target: 0 } }],
          },
        ],
      },
    ],
  },
};
