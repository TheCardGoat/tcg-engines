import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/actions/loading-up.generated.ts";
import { ourAccessories, enemyAccessories } from "../../authoring/nexus.ts";
export const LoadingUp = defineCard(acPrintedCard, {
  targetDeclaration: { target: ourAccessories, pairedTarget: enemyAccessories, min: 0, max: 2 },
  effects: [
    {
      type: "returnToHand",
      target: { type: "selected", group: "first", selector: ourAccessories },
    },
    {
      type: "returnToHand",
      target: { type: "selected", group: "second", selector: enemyAccessories },
      max: { type: "movedCount" },
    },
  ],
});
