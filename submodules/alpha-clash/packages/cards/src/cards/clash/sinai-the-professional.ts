//
// Sinai, the Professional (ac-ac6-156) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { createNanoshield, nanoshields, alphaHunterHost } from "../../authoring/tokens.ts";
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/sinai-the-professional.generated.ts";

export const SinaiTheProfessional = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      text: "Create a Nanoshield on entry.",
      trigger: { event: "enterPlay" },
      effects: [createNanoshield],
    },
    {
      kind: "triggered",
      text: "Attach your Nanoshield to target friendly Alpha Hunter.",
      trigger: { event: "enterPlay" },
      effects: [{ type: "attach", weapon: nanoshields, host: alphaHunterHost }],
    },
  ],
});
