import type { CanonicalCardDefinition } from "../definition.ts";

/** Siphoning Strike */
export const card: CanonicalCardDefinition = {
  id: "ven-146-166",
  printings: ["ven-146-166"],
  behavior: {
    targets: [{ kind: "unit", battlefield: true }],
    effects: [
      {
        type: "if",
        condition: { controlledCount: { kind: "rune", minimum: 7 } },
        effects: [{ type: "damage", to: { target: 0 }, amount: 7 }],
        otherwise: [{ type: "damage", to: { target: 0 }, amount: 4 }],
      },
      {
        type: "delay",
        event: "death",
        to: { target: 0 },
        once: true,
        ability: { effects: [{ type: "channel", amount: 1, exhausted: true }] },
      },
    ],
  },
};
