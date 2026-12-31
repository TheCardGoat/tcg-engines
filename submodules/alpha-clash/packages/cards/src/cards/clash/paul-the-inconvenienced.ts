import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/paul-the-inconvenienced.generated.ts";

export const PaulTheInconvenienced = defineCard(acPrintedCard, {
  additionalDiscard: 1,
  keywords: ["interception"],
  abilities: [
    {
      kind: "triggered",
      trigger: { event: "enterPlay" },
      text: "Search for the named Weapon and put it in the Accessory Zone, then shuffle.",
      effects: [
        {
          type: "tutor",
          target: {
            type: "card",
            controller: "friendly",
            zones: ["deck"],
            cardTypes: ["accessory"],
            subtypes: ["weapon"],
            names: ["Mozzerella Sticks", "Mozzarella Sticks"],
            excludeKeywords: ["unrivaled"],
          },
          controller: "friendly",
          destination: "accessoryZone",
          amount: 1,
        },
        { type: "shuffleDeck", controller: "friendly" },
      ],
    },
    {
      kind: "triggered",
      trigger: { event: "obstructDeclared" },
      text: "Get +3 attack on obstruct this turn.",
      condition: { type: "isObstructor" },
      effects: [
        { type: "modifyStats", target: { type: "self" }, attack: 3, duration: "endOfTurn" },
      ],
    },
  ],
});
