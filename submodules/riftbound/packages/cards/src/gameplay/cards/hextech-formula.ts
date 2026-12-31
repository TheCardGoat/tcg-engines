import type { CanonicalCardDefinition } from "../definition.ts";

/** Hextech Formula */
export const card: CanonicalCardDefinition = {
  id: "ven-062-166",
  printings: ["ven-062-166"],
  behavior: {
    effects: [],
    entersExhausted: true,
    activated: [
      {
        exhaust: true,
        targets: [{ kind: "gear", other: true }],
        effects: [{ type: "empower", to: { target: 0 } }],
      },
    ],
  },
};
