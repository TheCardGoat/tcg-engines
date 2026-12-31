import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/restraining-device.generated.ts";
import { clashgroundRelic } from "../../authoring/nexus.ts";
export const RestrainingDevice = defineCard(acPrintedCard, {
  keywords: ["bound"],
  abilities: clashgroundRelic("blue", "black"),
});
