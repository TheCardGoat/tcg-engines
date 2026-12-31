import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/mr-pendervick.generated.ts";
import { drawWithContenderRole } from "../../authoring/nexus.ts";
export const MrPendervick = defineCard(acPrintedCard, {
  keywords: ["bound"],
  abilities: [drawWithContenderRole("destroyer")],
});
