import type { CanonicalCardDefinition } from "../definition.ts";

/** Undying Legion */
export const card: CanonicalCardDefinition = {
  id: "unl-025-219",
  printings: ["unl-025-219"],
  behavior: {
    effects: [],
    trashPlay: { condition: "legion", cost: { energy: 3, power: 1, domains: ["fury"] } },
  },
};
