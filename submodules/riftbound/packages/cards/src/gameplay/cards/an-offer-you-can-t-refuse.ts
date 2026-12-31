import type { CanonicalCardDefinition } from "../definition.ts";

/** An Offer You Can't Refuse */
export const card: CanonicalCardDefinition = {
  id: "rad-101-167",
  printings: ["rad-101-167"],
  behavior: {
    timing: "action",
    targets: [{ kind: "gear" }],
    effects: [
      { type: "remember", key: "offerGear", from: { target: 0 } },
      { type: "kill", to: { target: 0 } },
      {
        type: "token",
        cardId: "unl-t05",
        amount: 1,
        location: "base",
        exhausted: true,
        player: { remembered: "offerGear", who: "controller" },
      },
    ],
  },
};
