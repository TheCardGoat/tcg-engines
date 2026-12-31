import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/serving-the-progenitors.generated.ts";

export const ServingTheProgenitors = defineCard(acPrintedCard, {
  conditionalAttachCost: { requiredPayment: { kind: "banishDifferentNames", loseHealth: 1 } },
  abilities: [
    {
      kind: "static",
      condition: { type: "selfAttached" },
      text: "Give the host +1/+0 and a Challenge trigger.",
      statMod: { target: { type: "self" }, attack: 1 },
      grantAbility: {
        target: { type: "self" },
        ability: {
          kind: "triggered",
          trigger: { event: "dealtClashDamageToContender" },
          optional: true,
          text: "Reveal two. You may take one and lose its specific cost, then banish up to one and order the rest on top.",
          effects: [
            {
              type: "lookTopPick",
              amount: 2,
              target: { type: "card", zones: ["deck"], controller: "friendly" },
              revealWindow: true,
              optionalPick: true,
              losePickedPips: true,
              mayBanishRemaining: true,
              remainderDestination: "top",
            },
          ],
        },
      },
    },
  ],
});
