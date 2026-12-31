//
// Iron Piston, Hydraulic Fury (ac-ac7-010) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/iron-piston-hydraulic-fury.generated.ts";

export const IronPistonHydraulicFury = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "unparsed",
      text: "When you Diminish, this gets +X/+0 until the end of the next clash where X is equal to the number of cards diminished. This card cannot get more than +4/+0 from this effect each clash.",
    },
    {
      kind: "unparsed",
      text: "While this card's attack power is five or more, this gets Breakthrough.",
    },
  ],
});
