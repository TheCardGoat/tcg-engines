import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/cyber-optics.generated.ts";
export const CyberOptics = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      text: "Whenever attached Clash attacks, you may engage this Weapon, then choose one: target player diminishes one, or inspect opponent's top card and optionally bottom it.",
      trigger: { event: "attackDeclared" },
      condition: { type: "selfAttached" },
      optional: true,
      cost: { kind: "engage", target: { type: "source" } },
      effects: [
        {
          type: "chooseOne",
          prompt: "Choose a Cyber Optics effect",
          options: [
            {
              label: "Target player diminishes one",
              effects: [
                {
                  type: "diminish",
                  controller: "friendly",
                  target: { type: "player", controller: "any", chosen: true },
                  amount: 1,
                },
              ],
            },
            {
              label: "Inspect opponent's top card",
              effects: [
                {
                  type: "foretell",
                  target: { type: "player", controller: "opponent", chosen: true },
                  amount: 1,
                },
              ],
            },
          ],
        },
      ],
    },
  ],
});
