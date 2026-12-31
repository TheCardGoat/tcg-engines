import type { CanonicalCardDefinition } from "../definition.ts";
import { equipment } from "../spiritforged-helpers.ts";

/** Doran's Ring */
export const card: CanonicalCardDefinition = {
  id: "sfd-124-221",
  printings: ["sfd-124-221"],
  behavior: {
    ...equipment("chaos"),
    attachment: {
      triggers: [
        {
          event: "conquer",
          effects: [
            { type: "discard", amount: 1 },
            { type: "draw", amount: 1 },
          ],
        },
      ],
    },
  },
};
