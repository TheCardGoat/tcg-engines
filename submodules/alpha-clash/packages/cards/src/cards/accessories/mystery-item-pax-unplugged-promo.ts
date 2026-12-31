//
// Mystery Item (PAX Unplugged Promo) (ac-ac2-092) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/mystery-item-pax-unplugged-promo.generated.ts";

export const MysteryItemPaxUnpluggedPromo = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      text: 'Whenever you attach this Weapon to a Clash card, roll a d6. This card has the corresponding effect -- 1-2: Attached Clash card gets, "Trigger - Attack: Your Contender gains one health." 3-4: Attached Clash card gets, "Trigger - Obstruct: Draw one card." 5-6: Once per turn, during your Primary Phase, while this card is in your Clash Zone, you may engage this card. If you do, draw one card then your Contender gains two health.',
      trigger: {
        event: "attached",
      },
      effects: [
        {
          type: "rollDie",
          sides: 6,
          ranges: [
            {
              max: 2,
              effects: [
                {
                  type: "grantAbility",
                  target: { type: "self" },
                  ability: {
                    kind: "triggered",
                    text: "Trigger - Attack: Your Contender gains one health.",
                    trigger: { event: "attackDeclared" },
                    effects: [
                      {
                        type: "gainHealth",
                        controller: "friendly",
                        amount: 1,
                      },
                    ],
                  },
                },
              ],
            },
            {
              max: 4,
              effects: [
                {
                  type: "grantAbility",
                  target: { type: "self" },
                  ability: {
                    kind: "triggered",
                    text: "Trigger - Obstruct: Draw one card.",
                    trigger: { event: "obstructDeclared" },
                    condition: { type: "isObstructor" },
                    effects: [
                      {
                        type: "draw",
                        controller: "friendly",
                        amount: 1,
                      },
                    ],
                  },
                },
              ],
            },
            {
              max: 6,
              effects: [
                {
                  type: "grantAbility",
                  target: { type: "self" },
                  ability: {
                    kind: "activated",
                    text: "Once per turn, during your Primary Phase, while this card is in your Clash Zone, you may engage this card. If you do, draw one card then your Contender gains two health.",
                    oncePerTurn: true,
                    cost: { kind: "engage", target: { type: "self" } },
                    effects: [
                      {
                        type: "draw",
                        controller: "friendly",
                        amount: 1,
                      },
                      {
                        type: "gainHealth",
                        controller: "friendly",
                        amount: 2,
                      },
                    ],
                  },
                },
              ],
            },
          ],
        },
      ],
    },
  ],
});
