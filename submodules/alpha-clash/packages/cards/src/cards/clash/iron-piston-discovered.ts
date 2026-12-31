//
// Iron Piston, Discovered (ac-ac7-009) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/iron-piston-discovered.generated.ts";

export const IronPistonDiscovered = defineCard(acPrintedCard, {
  abilities: [
    // "You may pay B" is the paid-trigger cost: paid when the Discover
    // resolves, skipping the effects when it isn't payable. The moved count
    // feeds "draw that many cards".
    {
      kind: "triggered",
      text: "Discover: You may pay B. If you do, put all cards in your hand on the bottom of your deck. If you do, draw that many cards.",
      trigger: { event: "diminished" },
      cost: { kind: "resources", cost: { total: 1, pips: { black: 1 } } },
      effects: [
        { type: "handToDeck", controller: "friendly", destination: "bottomOfDeck" },
        { type: "draw", controller: "friendly", amount: { type: "movedCount" } },
      ],
    },
  ],
});
