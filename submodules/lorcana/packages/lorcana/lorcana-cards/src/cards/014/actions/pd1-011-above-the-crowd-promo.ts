import type { ActionCard } from "@tcg/lorcana-types";
import { aboveTheCrowdPD1PromoI18n } from "./pd1-011-above-the-crowd-promo.i18n";

export const aboveTheCrowdPD1Promo: ActionCard = {
  id: "96v",
  canonicalId: "ci_ojw",
  slug: "lorcana-ci_ojw",
  printings: [
    {
      id: "set14-pd1-011-promo",
      artId: "ci_ojw-promo",
      setCode: "set14",
      collectorNumber: "11",
      rarity: "promo",
      imageUrl: "",
    },
  ],
  reprints: ["set14-095"],
  cardType: "action",
  name: "Above the Crowd",
  inkType: ["emerald"],
  franchise: "Goofy Movie",
  set: "014",
  cardNumber: 11,
  rarity: "special",
  specialRarity: "promo",
  cost: 5,
  inkable: true,
  externalIds: {
    lorcast: "crd_ad5100c1182246a1a864abd42423f715",
    tcgPlayer: "722445",
  },
  text: "Put chosen opposing character with 3 {S} or less on the bottom of their player's deck.",
  actionSubtype: "song",
  abilities: [
    {
      type: "action",
      text: "Put chosen opposing character with 3 {S} or less on the bottom of their player's deck.",
      effect: {
        type: "put-on-bottom",
        target: {
          selector: "chosen",
          count: 1,
          owner: "opponent",
          zones: ["play"],
          cardTypes: ["character"],
          filter: [
            {
              type: "strength-comparison",
              comparison: "less-or-equal",
              value: 3,
            },
          ],
        },
      },
    },
  ],
  i18n: aboveTheCrowdPD1PromoI18n,
};
