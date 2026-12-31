import { entryConditionResponse } from "./entry-condition-response.ts";

// Isolate the mandatory selection from restrictions on the granting card.
// The engine must check the chosen card's actual activation costs.
export const activateFromBanishment = entryConditionResponse("activate-from-banishment", {
  kind: "choose",
  selection: {
    id: "choice",
    kind: "choice",
    declared: "resolution",
    chooser: "controller",
    count: { kind: "exactly", amount: 1 },
    candidates: {
      kind: "card",
      zones: ["banishment"],
      relationship: "zone-of",
      player: "controller",
    },
  },
  effect: { kind: "activate-card", subject: { kind: "bound", binding: "choice" }, payCosts: true },
});
