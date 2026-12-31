import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/sonoro-pumped-up.generated.ts";

export const SonoroPumpedUp = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "static",
      text: "Gain +1/+1 if a friendly effect has readied another Clash this turn.",
      condition: { type: "readiedAnotherClashThisTurn" },
      statMod: { target: { type: "self" }, attack: 1, defense: 1 },
    },
  ],
});
