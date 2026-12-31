import { merge } from "../../authoring/synthoria.ts";
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/amalgamight-smashing-fury.generated.ts";

export const AmalgamightSmashingFury = defineCard(acPrintedCard, {
  keywords: ["exclusive"],
  keywordValues: { merge: 5 },
  alternateCost: merge(5),
  abilities: [
    {
      kind: "static",
      text: "Other Synthoria Clash cards get +1/+1.",
      statMod: {
        target: {
          type: "card",
          zones: ["clash"],
          cardTypes: ["clash"],
          planets: ["Synthoria"],
          excludeSelf: true,
        },
        attack: 1,
        defense: 1,
      },
    },
    {
      kind: "static",
      text: "Other Synthoria Clash cards with a Weapon get Breakthrough.",
      grantKeyword: {
        target: {
          type: "card",
          zones: ["clash"],
          cardTypes: ["clash"],
          planets: ["Synthoria"],
          excludeSelf: true,
          hasAttachedWeapon: true,
        },
        keyword: "breakthrough",
      },
    },
  ],
});
