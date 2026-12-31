import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/conquest-unrelenting.generated.ts";

export const ConquestUnrelenting = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "activated",
      text: "Once per Primary turn, ready while open.",
      phase: "primary",
      oncePerTurn: true,
      condition: { type: "portal", open: true },
      effects: [{ type: "ready", target: { type: "self" } }],
    },
  ],
});
