//
// Death, Agent of the Dark (ac-ac2-007) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/death-agent-of-the-dark.generated.ts";

export const DeathAgentOfTheDark = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      text: "If the Portal is closed, return this card to your hand instead of putting it into your Oblivion.",
      trigger: {
        event: "defeated",
      },
      condition: {
        type: "portal",
        open: false,
      },
      recheckConditionOnResolution: true,
      effects: [{ type: "returnToHand", target: { type: "self" } }],
    },
  ],
});
