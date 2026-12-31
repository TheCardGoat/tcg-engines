import { warOnly, ourMinions } from "../../authoring/war.ts";
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/fire-javelin.generated.ts";

export const FireJavelin = defineCard(acPrintedCard, {
  attachRestriction: warOnly,
  abilities: [
    {
      kind: "static",
      text: "The attached War gets +1/+1.",
      condition: { type: "selfAttached" },
      statMod: { target: { type: "self" }, attack: 1, defense: 1 },
    },
    {
      kind: "static",
      text: "While attached to your Contender, your War Minions deal one damage to target Clash card on Defeat.",
      condition: { type: "hostControlledBy", controller: "friendly" },
      grantAbility: {
        target: ourMinions,
        ability: {
          kind: "triggered",
          text: "Defeat. Deal one damage to target Clash card.",
          trigger: { event: "defeated" },
          effects: [
            {
              type: "dealDamage",
              damageType: "non-clash",
              amount: 1,
              target: { type: "card", zones: ["clash"], cardTypes: ["clash"], chosen: true },
            },
          ],
        },
      },
    },
    {
      kind: "triggered",
      trigger: { event: "endOfTurn" },
      condition: { type: "selfAttached" },
      text: "Detach at the end of your turn.",
      effects: [{ type: "detach", target: { type: "source" } }],
    },
  ],
});
