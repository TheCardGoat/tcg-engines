import type { CanonicalCardDefinition } from "../definition.ts";
import { equipment } from "../spiritforged-helpers.ts";

/** Forgefire Cape */
export const card: CanonicalCardDefinition = {
  id: "sfd-190-221",
  printings: ["sfd-190-221"],
  behavior: {
    ...equipment(undefined),
    keywords: { unique: 1 },
    attachment: {
      triggers: (["attack", "defend"] as const).map((event) => ({
        event,
        effects: [
          {
            type: "damage",
            amount: 2,
            to: { all: { kind: "unit", relation: "enemy", here: true } },
          },
        ],
      })),
    },
  },
};
