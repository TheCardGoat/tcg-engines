import type { CanonicalCardDefinition } from "../definition.ts";
import { hunt } from "../unleashed-helpers.ts";

/** Scorchclaw */
export const card: CanonicalCardDefinition = {
  id: "unl-016-219",
  printings: ["unl-016-219"],
  behavior: {
    effects: [],
    keywords: { hunt: 2, level: 1 },
    entersReadyIf: { minimumXp: 3 },
    xpBonuses: [{ minimum: 3, might: 1 }],
  },
};
