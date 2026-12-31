import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/actions/harvest-of-souls.generated.ts";
export const HarvestOfSouls = defineCard(acPrintedCard, {
  effects: [{ type: "eachPlayerBanishDraw" }],
});
