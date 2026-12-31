import type { CanonicalCardDefinition } from "../definition.ts";

/** Gem Jammer */
export const card: CanonicalCardDefinition = {
  id: "sfd-007-221",
  printings: ["sfd-007-221"],
  behavior: {
    effects: [],
    triggers: [
      {
        event: "play",
        targets: [{ kind: "unit" }],
        effects: [{ type: "keyword", to: { target: 0 }, keyword: "ganking", amount: 1 }],
      },
    ],
  },
};
