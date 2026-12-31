import type { CanonicalCardDefinition } from "../definition.ts";

/** Vi, Hotheaded */
export const card: CanonicalCardDefinition = {
  id: "unl-030-219",
  printings: ["unl-030-219", "unl-030a-219"],
  behavior: {
    effects: [],
    keywords: { deflect: 1 },
    activated: [
      {
        cost: { energy: 2, power: 1, domains: ["fury"] },
        effects: [{ type: "modify", to: "self", amount: { might: "self" } }],
      },
    ],
  },
};
