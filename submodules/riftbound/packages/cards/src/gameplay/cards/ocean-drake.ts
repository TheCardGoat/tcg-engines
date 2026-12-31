import type { CanonicalCardDefinition } from "../definition.ts";

/** Ocean Drake */
export const card: CanonicalCardDefinition = {
  id: "ven-115-166",
  printings: ["ven-115-166"],
  behavior: {
    effects: [],
    playLocation: "open",
    triggers: [
      {
        event: "play",
        optional: true,
        targets: [{ kind: "unit", notTag: "Dragon" }],
        effects: [{ type: "return", to: { target: 0 } }],
      },
    ],
  },
};
