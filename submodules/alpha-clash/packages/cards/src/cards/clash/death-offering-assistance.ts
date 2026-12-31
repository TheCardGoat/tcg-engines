import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/death-offering-assistance.generated.ts";

export const DeathOfferingAssistance = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      text: "On entry, you may pay two health to activate the Portal.",
      trigger: { event: "enterPlay" },
      optional: true,
      cost: { kind: "health", amount: 2 },
      effects: [{ type: "activatePortal" }],
    },
  ],
});
