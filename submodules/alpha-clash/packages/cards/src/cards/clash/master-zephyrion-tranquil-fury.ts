//
// Master Zephyrion, Tranquil Fury (ac-ac6-083) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/master-zephyrion-tranquil-fury.generated.ts";

export const MasterZephyrionTranquilFury = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "unparsed",
      text: "When you play a Basic Action for the first time each turn, this card gets +1/+0 until end of turn.",
    },
  ],
});
