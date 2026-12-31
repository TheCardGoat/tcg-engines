//
// Shadowlight, Eclipsing Fighter (ac-ac3-068) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/shadowlight-eclipsing-fighter.generated.ts";

export const ShadowlightEclipsingFighter = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      text: "When this card deals clash damage to an opponent's Contender, you may return this card to your hand. If you do, put a [Shadowlight] Clash card, not named [Shadowlight, Eclipsing Fighter], from your hand into your Clash Zone.",
      trigger: {
        event: "dealtClashDamageToContender",
      },
      optional: true,
      effects: [
        {
          type: "returnToHand",
          target: { type: "self" },
        },
        {
          type: "conditional",
          condition: { type: "movedCountAtLeast", value: 1 },
          then: [
            {
              type: "selectCards",
              min: 0,
              max: 1,
              moveRequirement: "clash",
              target: {
                type: "card",
                controller: "friendly",
                cardTypes: ["clash"],
                nameIncludes: "Shadowlight",
                zones: ["hand"],
                excludeNameIncludes: "Shadowlight, Eclipsing Fighter",
              },
              then: [
                {
                  type: "tutor",
                  controller: "friendly",
                  target: { type: "selected" },
                  destination: "clash",
                  amount: 1,
                  enterEngaged: true,
                },
              ],
            },
          ],
        },
      ],
    },
  ],
});
