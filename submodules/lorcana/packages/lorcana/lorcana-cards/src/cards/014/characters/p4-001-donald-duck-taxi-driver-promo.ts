import type { CharacterCard } from "@tcg/lorcana-types";
import { donaldDuckTaxiDriverP4PromoI18n } from "./p4-001-donald-duck-taxi-driver-promo.i18n";

export const donaldDuckTaxiDriverP4Promo: CharacterCard = {
  id: "xq8",
  canonicalId: "ci_1O3",
  slug: "lorcana-ci_1O3",
  printings: [
    {
      id: "set14-p4-001-promo",
      artId: "ci_1O3-promo",
      setCode: "set14",
      collectorNumber: "1",
      rarity: "promo",
      imageUrl: "",
    },
  ],
  reprints: ["set14-110"],
  cardType: "character",
  name: "Donald Duck",
  version: "Taxi Driver",
  inkType: ["ruby"],
  set: "014",
  cardNumber: 1,
  rarity: "special",
  specialRarity: "promo",
  cost: 3,
  strength: 4,
  willpower: 2,
  lore: 1,
  inkable: false,
  externalIds: {
    lorcast: "crd_071036b6a837424086cfa2a31bd25f53",
    tcgPlayer: "722460",
  },
  text: [
    {
      title: "RUSH HOUR",
      description:
        "When you play this character, chosen character gains Rush this turn. (They can challenge the turn they're played.)",
    },
  ],
  classifications: ["Dreamborn", "Hero"],
  abilities: [
    {
      id: "1O3-1",
      name: "RUSH HOUR",
      type: "triggered",
      text: "RUSH HOUR When you play this character, chosen character gains Rush this turn. (They can challenge the turn they're played.)",
      trigger: {
        event: "play",
        on: "SELF",
        timing: "when",
      },
      effect: {
        type: "gain-keyword",
        keyword: "Rush",
        duration: "this-turn",
        target: {
          selector: "chosen",
          count: 1,
          owner: "any",
          zones: ["play"],
          cardTypes: ["character"],
        },
      },
    },
  ],
  i18n: donaldDuckTaxiDriverP4PromoI18n,
};
