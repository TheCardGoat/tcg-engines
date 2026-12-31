import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/heavy-arsenal.generated.ts";
import { clashgroundRelic } from "../../authoring/nexus.ts";
export const HeavyArsenal = defineCard(acPrintedCard, {
  keywords: ["bound"],
  abilities: clashgroundRelic("red", "black"),
});
