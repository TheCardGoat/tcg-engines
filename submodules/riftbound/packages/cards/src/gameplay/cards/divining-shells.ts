import type { CanonicalCardDefinition } from "../definition.ts";

/** Divining Shells */
export const card: CanonicalCardDefinition = {
  id: "unl-161-219",
  printings: ["unl-161-219"],
  behavior: {
    effects: [],
    keywords: { vision: 1 },
    activated: [
      {
        timing: "action",
        exhaust: true,
        cardCosts: [{ type: "kill", amount: 1, self: true }],
        targets: [{ kind: "unit" }],
        effects: [{ type: "modify", amount: 2, to: { target: 0 } }],
      },
    ],
  },
};
