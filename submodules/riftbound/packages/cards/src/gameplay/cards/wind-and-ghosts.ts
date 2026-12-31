import type { CanonicalCardDefinition } from "../definition.ts";

/** Wind and Ghosts */
export const card: CanonicalCardDefinition = {
  id: "ven-106-166",
  printings: ["ven-106-166"],
  behavior: {
    timing: "action",
    targets: [{ kind: "unit", battlefield: true }],
    effects: [
      {
        type: "ifCard",
        to: { target: 0 },
        condition: { maxMight: 3 },
        effects: [{ type: "banish", to: { target: 0 } }],
        otherwise: [{ type: "return", to: { target: 0 } }],
      },
    ],
  },
};
