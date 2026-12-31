import type { CanonicalCardDefinition } from "../definition.ts";

/** Dockside Lock-Up */
export const card: CanonicalCardDefinition = {
  id: "rad-136-167",
  printings: ["rad-136-167"],
  behavior: {
    effects: [],
    keywords: { deploy: 1 },
    triggers: [
      {
        event: "play",
        targets: [{ kind: "unit", here: true }],
        effects: [{ type: "banish", to: { target: 0 }, link: "prisoner" }],
      },
      {
        event: "hold",
        cardCosts: [{ type: "kill", amount: 1, self: true }],
        effects: [{ type: "playCard", to: { banishedWith: "prisoner" }, ignoreCost: "base" }],
      },
    ],
  },
};
