//
// Conquest, Triumphant One (ac-sotv-024) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/conquest-triumphant-one.generated.ts";

export const ConquestTriumphantOne = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "unparsed",
      text: "[Harbinger]",
    },
    {
      kind: "unparsed",
      text: "If you control a Weapon, you may play this for W less.",
    },
    {
      kind: "unparsed",
      text: "Attach a Weapon you control that costs two or less to this.",
    },
    {
      kind: "unparsed",
      text: "If you triggered a Trigger - Victory this turn, this gets +1/+1 until end of turn.",
    },
  ],
});
