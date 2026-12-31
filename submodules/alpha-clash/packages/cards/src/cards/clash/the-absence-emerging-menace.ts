import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/the-absence-emerging-menace.generated.ts";

export const TheAbsenceEmergingMenace = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      text: "Void: You may play this card.",
      trigger: { event: "banished" },
      effects: [{ type: "playClashFromBanish", target: { type: "self" } }],
    },
  ],
});
