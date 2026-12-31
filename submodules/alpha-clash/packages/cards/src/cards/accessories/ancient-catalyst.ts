import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/ancient-catalyst.generated.ts";
import { clashgroundRelic } from "../../authoring/nexus.ts";
export const AncientCatalyst = defineCard(acPrintedCard, {
  keywords: ["bound"],
  abilities: clashgroundRelic("white", "blue"),
});
