import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/scarab-mob.generated.ts";
import { clashgroundRelic } from "../../authoring/nexus.ts";
export const ScarabMob = defineCard(acPrintedCard, {
  keywords: ["bound"],
  abilities: clashgroundRelic("blue", "green"),
});
