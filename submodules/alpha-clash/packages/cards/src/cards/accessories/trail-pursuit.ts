import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/trail-pursuit.generated.ts";
import { clashgroundRelic } from "../../authoring/nexus.ts";
export const TrailPursuit = defineCard(acPrintedCard, {
  keywords: ["bound"],
  abilities: clashgroundRelic("white", "green"),
});
