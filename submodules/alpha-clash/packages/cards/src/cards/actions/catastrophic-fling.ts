import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/actions/catastrophic-fling.generated.ts";

export const CatastrophicFling = defineCard(acPrintedCard, {
  effects: [
    {
      type: "empower",
      target: { type: "card", zones: ["clash"], cardTypes: ["clash"], chosen: true },
    },
  ],
  abilities: [
    {
      kind: "static",
      condition: { type: "selfAttached" },
      text: "When the holder's controller plays a Clashground, deal five unpreventable damage to the holder.",
      grantAbility: {
        target: { type: "self" },
        ability: {
          kind: "triggered",
          text: "Deal five unpreventable damage to this card.",
          trigger: { event: "cardPlayed", cardType: "clashground" },
          observer: { controller: "friendly", cardTypes: ["clashground"] },
          effects: [
            {
              type: "dealDamage",
              target: { type: "self" },
              amount: 5,
              damageType: "non-clash",
              unpreventable: true,
            },
          ],
        },
      },
    },
  ],
});
