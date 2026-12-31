import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/synthorians-destructive-beings.generated.ts";
import { merge } from "../../authoring/synthoria.ts";
export const SynthoriansDestructiveBeings = defineCard(acPrintedCard, {
  keywords: ["resonance"],
  keywordValues: { merge: 4 },
  alternateCost: merge(4),
  abilities: [
    {
      kind: "static",
      text: "+1/+1 for each different keyword ability.",
      statMod: {
        target: { type: "self" },
        attack: { type: "keywordCount" },
        defense: { type: "keywordCount" },
      },
    },
  ],
});
