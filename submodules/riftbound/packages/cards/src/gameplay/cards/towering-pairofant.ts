import type { CanonicalCardDefinition } from "../definition.ts";

/** Towering Pairofant */
export const card: CanonicalCardDefinition = {
  id: "unl-008-219",
  printings: ["unl-008-219"],
  behavior: {
    effects: [],
    keywords: { assault: 1 },
    entersReadyIf: "unitDiedThisTurn",
  },
};
