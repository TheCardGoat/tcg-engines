import type { CanonicalCardDefinition } from "../definition.ts";

/** Bloodharbor Ripper */
export const card: CanonicalCardDefinition = {
  id: "unl-185-219",
  printings: ["unl-185-219", "unl-228-219", "unl-228-star-219"],
  behavior: {
    effects: [],
    activated: [
      {
        cost: { energy: 1, power: 0, domains: [] },
        exhaust: true,
        targets: [{ kind: "unit", relation: "friendly", battlefield: true }],
        effects: [
          { type: "return", to: { target: 0 } },
          { type: "token", cardId: "unl-t05", amount: 1, location: "base", exhausted: true },
        ],
      },
    ],
  },
};
