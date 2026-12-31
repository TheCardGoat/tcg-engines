import { warOnly, detachJavelin } from "../../authoring/war.ts";
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/sniper-javelin.generated.ts";

export const SniperJavelin = defineCard(acPrintedCard, {
  attachRestriction: warOnly,
  abilities: [
    {
      kind: "static",
      text: "The attached War gets +1/+0. On Attack you may detach this to damage target Clash card.",
      condition: { type: "selfAttached" },
      statMod: { target: { type: "self" }, attack: 1, defense: 0 },
      grantAbility: {
        target: { type: "self" },
        ability: {
          kind: "triggered",
          trigger: { event: "attackDeclared" },
          optional: true,
          text: "Detach Sniper Javelin? Deal two damage, or four to a card with Flight.",
          effects: [
            detachJavelin([
              {
                type: "bindTarget",
                binding: "mark",
                target: { type: "card", zones: ["clash"], cardTypes: ["clash"], chosen: true },
              },
              {
                type: "conditional",
                condition: { type: "boundCardHasKeyword", binding: "mark", keyword: "flight" },
                then: [
                  {
                    type: "dealDamage",
                    target: { type: "bound", binding: "mark" },
                    damageType: "non-clash",
                    amount: 4,
                  },
                ],
                otherwise: [
                  {
                    type: "dealDamage",
                    target: { type: "bound", binding: "mark" },
                    damageType: "non-clash",
                    amount: 2,
                  },
                ],
              },
            ]),
          ],
        },
      },
    },
  ],
});
