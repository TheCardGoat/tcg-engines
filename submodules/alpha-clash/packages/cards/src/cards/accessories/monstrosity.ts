import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/monstrosity.generated.ts";
import { clashgroundRelic } from "../../authoring/nexus.ts";
export const Monstrosity = defineCard(acPrintedCard, {
  keywords: ["bound"],
  abilities: clashgroundRelic("green", "black"),
});
