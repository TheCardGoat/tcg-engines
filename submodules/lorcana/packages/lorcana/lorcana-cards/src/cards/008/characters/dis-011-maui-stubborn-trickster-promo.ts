import type { CharacterCard } from "@tcg/lorcana-types";
import { mauiStubbornTricksterDISPromoI18n } from "./dis-011-maui-stubborn-trickster-promo.i18n";

export const mauiStubbornTricksterDISPromo: CharacterCard = {
  id: "ZWK",
  canonicalId: "ci_axI",
  slug: "lorcana-ci_axI",
  printings: [
    {
      id: "set8-dis-011-promo",
      artId: "ci_axI-promo",
      setCode: "set8",
      collectorNumber: "11",
      rarity: "promo",
      imageUrl: "",
    },
  ],
  reprints: ["set8-110"],
  cardType: "character",
  name: "Maui",
  version: "Stubborn Trickster",
  inkType: ["emerald", "steel"],
  franchise: "Moana",
  set: "008",
  cardNumber: 11,
  rarity: "special",
  specialRarity: "promo",
  cost: 6,
  strength: 4,
  willpower: 4,
  lore: 3,
  inkable: true,
  externalIds: {
    lorcast: "crd_e58f4c06ff8049e791b111019217c486",
    tcgPlayer: "630062",
  },
  text: [
    {
      title: "I'M NOT FINISHED YET",
      description:
        "When this character is banished, choose one:\n- Put 2 damage counters on all opposing characters.\n- Banish all opposing items.\n- Banish all opposing locations.",
    },
  ],
  classifications: ["Storyborn", "Hero", "Deity"],
  abilities: [
    {
      id: "axI-1",
      name: "I'M NOT FINISHED YET",
      text: "I'M NOT FINISHED YET When this character is banished, choose one:\n- Put 2 damage counters on all opposing characters.\n- Banish all opposing items.\n- Banish all opposing locations.",
      type: "triggered",
      trigger: {
        event: "banish",
        on: "SELF",
        timing: "when",
      },
      effect: {
        type: "choice",
        optionLabels: [
          "Put 2 damage counters on all opposing characters.",
          "Banish all opposing items.",
          "Banish all opposing locations.",
        ],
        options: [
          {
            type: "put-damage",
            amount: 2,
            target: "ALL_OPPOSING_CHARACTERS",
          },
          {
            type: "banish",
            target: "ALL_OPPOSING_ITEMS",
          },
          {
            type: "banish",
            target: "ALL_OPPOSING_LOCATIONS",
          },
        ],
      },
    },
  ],
  i18n: mauiStubbornTricksterDISPromoI18n,
};
