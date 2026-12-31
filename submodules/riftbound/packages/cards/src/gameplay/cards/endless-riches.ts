import type { CanonicalCardDefinition } from "../definition.ts";

/** Endless Riches */
export const card: CanonicalCardDefinition = {
  id: "ven-022-166",
  printings: ["ven-022-166"],
  behavior: {
    effects: [],
    triggers: [
      { event: "play", effects: [{ type: "banishHandAndTrash" }, { type: "burn", amount: 7 }] },
    ],
    skipStartPhases: ["draw"],
    allowTrashPlay: true,
    banishInsteadOfTrashExceptDeck: true,
  },
};
