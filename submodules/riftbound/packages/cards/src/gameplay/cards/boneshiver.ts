import type { CanonicalCardDefinition } from "../definition.ts";
import { equip, equipment } from "../spiritforged-helpers.ts";

/** Boneshiver */
export const card: CanonicalCardDefinition = {
  id: "sfd-118-221",
  printings: ["sfd-118-221"],
  behavior: {
    ...equipment("body"),
    activated: [equip("body", 1)],
    attachment: {
      triggers: [{ event: "conquer", effects: [{ type: "channel", amount: 1, exhausted: true }] }],
    },
  },
};
