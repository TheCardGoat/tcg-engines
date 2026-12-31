import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/dragon-s-wrath.generated.ts";

export const DragonSWrath = defineCard(acPrintedCard, {
  deckRestrictions: [{ affiliations: ["dragon", "alpha"] }],
  manifestCost: { kind: "wrathTemper" },
  abilities: [
    {
      kind: "static",
      text: "Temper grants Brutal 1 to the holder.",
      condition: {
        type: "counterCount",
        counter: "temper",
        comparison: { operator: "gte", value: 1 },
      },
      grantKeyword: { target: { type: "self" }, keyword: "brutal", value: 1 },
    },
    {
      kind: "static",
      text: "Temper grants Enrage 1 to the holder.",
      condition: {
        type: "counterCount",
        counter: "temper",
        comparison: { operator: "gte", value: 1 },
      },
      grantKeyword: { target: { type: "self" }, keyword: "enrage", value: 1 },
    },
    {
      kind: "static",
      text: "The holder gains a defense bonus and a Challenge trigger.",
      condition: { type: "selfAttached" },
      statMod: { target: { type: "self" }, defense: 1 },
      grantAbility: {
        target: { type: "self" },
        ability: {
          kind: "triggered",
          text: "Temper a Weapon you control on Challenge.",
          trigger: { event: "dealtClashDamageToContender" },
          effects: [
            {
              type: "optional",
              prompt: "Temper this Weapon?",
              effects: [
                {
                  type: "addCounters",
                  counter: "temper",
                  amount: 1,
                  target: {
                    type: "card",
                    zones: ["clash", "accessory"],
                    controller: "friendly",
                    cardTypes: ["accessory"],
                    subtypes: ["weapon", "contender-weapon"],
                    chosen: true,
                  },
                },
              ],
            },
          ],
        },
      },
    },
  ],
});
