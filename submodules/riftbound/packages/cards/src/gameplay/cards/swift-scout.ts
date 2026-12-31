import type { CanonicalCardDefinition } from "../definition.ts";
import { unit, target } from "../behaviors-helpers.ts";

/** Swift Scout */
export const card: CanonicalCardDefinition = {
  id: "ogn-263-298",
  printings: ["ogn-263-298", "ogn-307-298", "ogn-307-star-298"],
  behavior: {
    effects: [],
    passive: "energyHide",
    activated: [
      {
        cost: { energy: 1, power: 0, domains: [] },
        exhaust: true,
        targets: [{ kind: "unit", tag: "Teemo", owner: "self", zone: ["board", "champion"] }],
        effects: [{ type: "return", to: target }],
      },
    ],
  },
};
