import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/steampunk-ingenuity.generated.ts";
import { clashgroundRelic } from "../../authoring/nexus.ts";
export const SteampunkIngenuity = defineCard(acPrintedCard, {
  keywords: ["bound"],
  abilities: clashgroundRelic("red", "green"),
});
