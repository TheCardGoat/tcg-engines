//
// Moxie, Alpha Hunting Specialist (ac-ac1-006) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/moxie-alpha-hunting-specialist.generated.ts";

export const MoxieAlphaHuntingSpecialist = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      text: "Trigger - Enter: You may reveal the top three cards of your deck. If you do, you may put a [Webber] or [Edwards] Clash card with an initial resource cost of three or less from among them into your Clash Zone engaged. Then put the remaining cards into your Oblivion.",
      trigger: {
        event: "enterPlay",
      },
      optional: true,
      effects: [
        {
          type: "lookTopPick",
          amount: 3,
          revealWindow: true,
          target: {
            type: "card",
            zones: ["deck"],
            controller: "friendly",
            cardTypes: ["clash"],
            characterNames: ["Webber", "Edwards"],
            costAtMost: 3,
          },
          destination: "clash",
          enterEngaged: true,
          remainderDestination: "oblivion",
        },
      ],
    },
  ],
});
