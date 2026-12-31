import type { CanonicalCardDefinition } from "../definition.ts";
import { equipment } from "../spiritforged-helpers.ts";

/** Eye of the Herald */
export const card: CanonicalCardDefinition = {
  id: "sfd-153-221",
  printings: ["sfd-153-221"],
  behavior: {
    ...equipment("order"),
    attachment: {
      triggers: [
        {
          event: "move",
          effects: [{ type: "token", cardId: "ogn-271-298", amount: 1, location: "here" }],
        },
      ],
    },
  },
};
