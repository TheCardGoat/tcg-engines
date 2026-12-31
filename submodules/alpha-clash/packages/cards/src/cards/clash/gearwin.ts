import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/gearwin.generated.ts";
import { drawWithContenderRole } from "../../authoring/nexus.ts";
export const Gearwin = defineCard(acPrintedCard, {
  keywords: ["bound"],
  abilities: [drawWithContenderRole("savior")],
});
