import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/rallying-war-club.generated.ts";
export const RallyingWarClub = defineCard(acPrintedCard, {
  attachRestriction: {
    text: "Only a Krung Contender can hold this Weapon.",
    host: { type: "card", cardTypes: ["contender"], nameIncludes: "Krung" },
  },
  abilities: [
    {
      kind: "static",
      text: "Attached Contender gets +1/+0.",
      condition: { type: "selfAttached" },
      statMod: { target: { type: "self" }, attack: 1, defense: 0 },
    },
    {
      kind: "triggered",
      text: "Whenever attached Contender attacks, you may send this Weapon to Oblivion. If you do, friendly Discarded Clash cards get Torment until turn end.",
      trigger: { event: "attackDeclared" },
      condition: { type: "selfAttached" },
      optional: true,
      effects: [
        { type: "sendToOblivion", target: { type: "source" } },
        {
          type: "conditional",
          condition: { type: "movedCountAtLeast", value: 1 },
          then: [
            {
              type: "gainKeyword",
              target: {
                type: "card",
                controller: "friendly",
                cardTypes: ["clash"],
                zones: ["clash"],
                affiliations: ["discarded"],
              },
              keyword: "torment",
              duration: "endOfTurn",
            },
          ],
        },
      ],
    },
    {
      kind: "triggered",
      text: "At the start of your turn, if attached, set target Discarded Ambush Clash from your Oblivion facedown in your Accessory Zone.",
      trigger: { event: "startOfTurn" },
      condition: { type: "selfAttached" },
      effects: [
        {
          type: "chooseTarget",
          target: {
            type: "card",
            controller: "friendly",
            cardTypes: ["clash"],
            zones: ["oblivion"],
            affiliations: ["discarded"],
            keywords: ["ambush"],
          },
          effects: [
            {
              type: "setFaceDown",
              fromZone: "oblivion",
              target: {
                type: "card",
                controller: "friendly",
                cardTypes: ["clash"],
                zones: ["oblivion"],
                affiliations: ["discarded"],
                keywords: ["ambush"],
                chosen: true,
              },
            },
          ],
        },
      ],
    },
  ],
});
