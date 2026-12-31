import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/celestial-wrath.generated.ts";

export const CelestialWrath = defineCard(acPrintedCard, {
  effects: [
    {
      type: "selectCards",
      target: { type: "card", zones: ["hand"], controller: "friendly", affiliations: ["dragon"] },
      min: 0,
      max: 3,
      then: [
        { type: "revealCards", target: { type: "selected" } },
        { type: "returnToDeckBottom", target: { type: "selected", zones: ["hand"] } },
        {
          type: "conditional",
          condition: { type: "movedCountAtLeast", value: 1 },
          then: [
            {
              type: "withX",
              amount: { type: "movedCount" },
              effects: [
                { type: "draw", controller: "friendly", amount: "x" },
                {
                  type: "wrath",
                  effects: [
                    {
                      type: "selectCards",
                      target: {
                        type: "card",
                        zones: ["clash"],
                        controller: "opponent",
                        cardTypes: ["clash"],
                      },
                      targeted: true,
                      min: 0,
                      max: "x",
                      then: [
                        {
                          type: "dealDamage",
                          damageType: "non-clash",
                          amount: "x",
                          target: { type: "selected" },
                        },
                      ],
                    },
                  ],
                },
              ],
            },
          ],
        },
      ],
    },
  ],
});
