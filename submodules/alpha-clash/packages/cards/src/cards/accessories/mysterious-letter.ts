import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/mysterious-letter.generated.ts";
import { clashgroundRelic } from "../../authoring/nexus.ts";
export const MysteriousLetter = defineCard(acPrintedCard, {
  keywords: ["bound"],
  abilities: clashgroundRelic("white", "red"),
});
