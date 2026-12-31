import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/despair-incarnate.generated.ts";
import { clashgroundRelic } from "../../authoring/nexus.ts";
export const DespairIncarnate = defineCard(acPrintedCard, {
  keywords: ["bound"],
  abilities: clashgroundRelic("white", "black"),
});
