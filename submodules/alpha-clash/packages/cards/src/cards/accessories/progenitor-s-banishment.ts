import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/progenitor-s-banishment.generated.ts";

export const ProgenitorSBanishment = defineCard(acPrintedCard, {
  deckRestrictions: [{ affiliations: ["progenitor"] }],
  abilities: [
    {
      kind: "triggered",
      text: "Trigger - Enter: Draw a card.",
      trigger: { event: "enterPlay" },
      effects: [{ type: "draw", controller: "friendly", amount: 1 }],
    },
    {
      kind: "activated",
      text: "Engage and banish this. For the next Clash this turn, you may pay blue for colored costs and lose one health per substitution.",
      cost: { kind: "engage", target: { type: "self" } },
      effects: [
        { type: "banish", target: { type: "self" } },
        { type: "nextClashPipSubstitution", color: "blue", healthLoss: 1 },
      ],
    },
  ],
});
