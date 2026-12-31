//
// Moxie's Heavy Power Armor (ac-ac1-018) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/moxie-s-heavy-power-armor.generated.ts";

export const MoxieSHeavyPowerArmor = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "static",
      text: "Attached Clash card gets +4/+4 and Flight.",
      statMod: {
        target: {
          type: "self",
        },
        attack: 4,
        defense: 4,
      },
      grantKeyword: {
        target: {
          type: "self",
        },
        keyword: "flight",
      },
    },
    {
      kind: "triggered",
      text: "Trigger - Enter: Deal one damage to your Contender.",
      trigger: {
        event: "enterPlay",
      },
      effects: [
        {
          type: "dealDamage",
          target: {
            type: "contender",
            controller: "friendly",
          },
          amount: 1,
          damageType: "non-clash",
        },
      ],
    },
    {
      kind: "static",
      text: "If you control three or more (Alpha Hunter symbol) Clash cards, this card costs one less B to attach.",
      condition: {
        type: "clashCardCount",
        controller: "friendly",
        comparison: {
          operator: "gte",
          value: 3,
        },
      },
      attachCostReduction: {
        target: {
          type: "self",
        },
        amount: 1,
        color: "black",
      },
    },
  ],
  attachRestriction: {
    text: "This card can only be attached to (Alpha Hunter symbol) Clash cards.",
    host: {
      type: "card",
      cardTypes: ["clash"],
      affiliations: ["alpha-hunter"],
    },
  },
});
