//
// Warcry, Punishing Predator (ac-ac7-087) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/warcry-punishing-predator.generated.ts";

export const WarcryPunishingPredator = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      text: "Trigger - Victory: If this dealt seven or more damage while attacking this clash, draw a card.",
      // The non-observer victory trigger matches this card as the dealer.
      // "Dealt seven or more damage while attacking" is modeled as its
      // live attack power at the damage step (mods are still active there).
      trigger: {
        event: "victory",
      },
      condition: {
        type: "selfStatAtLeast",
        stat: "attack",
        value: 7,
      },
      effects: [{ type: "draw", controller: "friendly", amount: 1 }],
    },
  ],
});
