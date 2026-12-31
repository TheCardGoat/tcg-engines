import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/syndicate-device.generated.ts";

export const SyndicateDevice = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "static",
      text: "The attached card gets +1/+1 and may remove a Temper Counter to draw on Challenge.",
      condition: { type: "selfAttached" },
      statMod: { target: { type: "self" }, attack: 1, defense: 1 },
      grantAbility: {
        target: { type: "self" },
        ability: {
          kind: "triggered",
          trigger: { event: "dealtClashDamageToContender" },
          text: "Challenge. You may remove a Temper Counter from an attached card. If you do, you may draw.",
          effects: [
            {
              type: "removeCountersAmong",
              target: {
                type: "card",
                zones: ["clash", "accessory"],
                attachedTo: { type: "source" },
              },
              counter: "temper",
              min: 0,
              max: 1,
              then: [
                {
                  type: "optional",
                  prompt: "Draw a card?",
                  effects: [{ type: "draw", controller: "friendly", amount: 1 }],
                },
              ],
            },
          ],
        },
      },
    },
  ],
});
