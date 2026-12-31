import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/assault-rifle.generated.ts";
export const AssaultRifle = defineCard(acPrintedCard, {
  attachRestriction: {
    text: "Only an Alpha Hunter Clash can hold this Weapon.",
    host: { type: "card", cardTypes: ["clash"], affiliations: ["alpha-hunter"] },
  },
  abilities: [
    {
      kind: "static",
      text: "Attached Clash gets Interception and an Obstruct damage trigger.",
      condition: { type: "selfAttached" },
      grantKeyword: { target: { type: "self" }, keyword: "interception" },
      grantAbility: {
        target: { type: "self" },
        ability: {
          kind: "triggered",
          text: "Trigger - Obstruct: Choose up to three target Clash cards. Deal one damage to each.",
          trigger: { event: "obstructDeclared" },
          condition: { type: "isObstructor" },
          effects: [
            {
              type: "selectCards",
              targeted: true,
              target: { type: "card", controller: "any", cardTypes: ["clash"], zones: ["clash"] },
              min: 0,
              max: 3,
              then: [
                {
                  type: "dealDamage",
                  target: {
                    type: "selected",
                    selector: {
                      type: "card",
                      controller: "any",
                      cardTypes: ["clash"],
                      zones: ["clash"],
                    },
                  },
                  amount: 1,
                  damageType: "non-clash",
                },
              ],
            },
          ],
        },
      },
    },
  ],
});
