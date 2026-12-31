import type { CanonicalCardDefinition } from "../definition.ts";

/** Field Musicians */
export const card: CanonicalCardDefinition = {
  id: "ven-026-166",
  printings: ["ven-026-166"],
  behavior: {
    effects: [],
    triggers: [
      {
        event: "play",
        targets: [{ kind: "unit" }],
        effects: [{ type: "modify", to: { target: 0 }, amount: 3 }],
      },
    ],
  },
};
