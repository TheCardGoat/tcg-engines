import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/windhoof.generated.ts";
import { drawWithContenderRole } from "../../authoring/nexus.ts";
export const Windhoof = defineCard(acPrintedCard, {
  keywords: ["bound"],
  abilities: [drawWithContenderRole("destroyer")],
});
