import type { CanonicalCardDefinition } from "../definition.ts";
import { repeat } from "../spiritforged-helpers.ts";

/** Called Shot */
export const card: CanonicalCardDefinition = {
  id: "sfd-122-221",
  printings: ["sfd-122-221"],
  behavior: {
    timing: "action",
    repeat: repeat(0, 1, ["chaos"]),
    effects: [
      { type: "inspectDeck", amount: 2, remainder: "rest", select: { destination: "hand" } },
      { type: "recycleCards", to: { selected: "rest" } },
    ],
  },
};
