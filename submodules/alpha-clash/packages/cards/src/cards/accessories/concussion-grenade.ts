//
// Concussion Grenade (ac-st3-004) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { toss, enemyHost, spent } from "../../authoring/grenades.ts";
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/concussion-grenade.generated.ts";

export const ConcussionGrenade = defineCard(acPrintedCard, {
  abilities: [
    toss,
    {
      kind: "triggered",
      text: "When the opposing host readies, put it on top of its owner's deck, then send this to Oblivion.",
      condition: enemyHost,
      trigger: { event: "hostReadied" },
      effects: [
        { type: "returnToDeckTop", target: { type: "eventCard", zones: ["clash"] } },
        spent,
      ],
    },
  ],
});
