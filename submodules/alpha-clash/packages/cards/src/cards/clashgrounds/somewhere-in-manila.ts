//
// Somewhere in Manila (ac-ac4-035) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clashgrounds/somewhere-in-manila.generated.ts";

export const SomewhereInManila = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      text: "When a Contender Weapon you control is sent to Oblivion, you may send this card to Oblivion. If you do, put that Contender Weapon on top of your deck.",
      trigger: { event: "sentToOblivion" },
      observer: {
        controller: "friendly",
        cardTypes: ["accessory"],
        subtypes: ["contender-weapon"],
      },
      optional: true,
      cost: { kind: "sendSelf" },
      effects: [{ type: "returnToDeckTop", target: { type: "eventCard", zones: ["oblivion"] } }],
    },
  ],
});
