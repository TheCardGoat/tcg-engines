import type { CanonicalCardDefinition } from "../definition.ts";

/** Guttural Roar */
export const card: CanonicalCardDefinition = {
  id: "ven-072-166",
  printings: ["ven-072-166"],
  behavior: {
    timing: "action",
    targets: [{ kind: "unit" }],
    effects: [
      {
        type: "ifCard",
        to: { target: 0 },
        condition: "empowered",
        effects: [{ type: "modify", to: { target: 0 }, amount: 4 }],
        otherwise: [{ type: "modify", to: { target: 0 }, amount: 2 }],
      },
    ],
  },
};
