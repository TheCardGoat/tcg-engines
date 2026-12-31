import type { CanonicalCardDefinition } from "../definition.ts";
import { friendly } from "../spiritforged-helpers.ts";

/** Rally the Troops */
export const card: CanonicalCardDefinition = {
  id: "sfd-166-221",
  printings: ["sfd-166-221"],
  behavior: {
    timing: "action",
    effects: [
      {
        type: "delay",
        event: "play",
        filter: friendly,
        ability: { effects: [{ type: "buff", to: "subject" }] },
      },
      { type: "draw", amount: 1 },
    ],
  },
};
