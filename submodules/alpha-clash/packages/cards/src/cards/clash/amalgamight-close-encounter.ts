import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/amalgamight-close-encounter.generated.ts";
import { graft } from "../../authoring/synthoria.ts";
export const AmalgamightCloseEncounter = defineCard(acPrintedCard, {
  keywords: ["close-combat"],
  abilities: [graft("blue", "white")],
});
