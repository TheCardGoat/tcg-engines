import type { CharacterCard } from "@tcg/lorcana-types";
import { moanaKakamoraLeaderDISPromoI18n } from "./dis-010-moana-kakamora-leader-promo.i18n";

import { shift } from "../../../helpers/abilities/shift";

export const moanaKakamoraLeaderDISPromo: CharacterCard = {
  id: "GpC",
  canonicalId: "ci_OXn",
  slug: "lorcana-ci_OXn",
  printings: [
    {
      id: "set6-dis-010-promo",
      artId: "ci_OXn-promo",
      setCode: "set6",
      collectorNumber: "10",
      rarity: "promo",
      imageUrl: "",
    },
  ],
  reprints: ["set6-121"],
  cardType: "character",
  name: "Moana",
  version: "Kakamora Leader",
  inkType: ["ruby"],
  franchise: "Moana",
  set: "006",
  cardNumber: 10,
  rarity: "special",
  specialRarity: "promo",
  cost: 7,
  strength: 6,
  willpower: 5,
  lore: 1,
  inkable: true,
  externalIds: {
    lorcast: "crd_ea56665b30604ff0977e95ad7442f5f5",
    tcgPlayer: "588360",
  },
  text: [
    {
      title: "Shift 5",
    },
    {
      title: "GATHERING FORCES",
      description:
        "When you play this character, you may move any number of your characters to the same location for free. Gain 1 lore for each character you moved.",
    },
  ],
  classifications: ["Floodborn", "Hero", "Princess", "Pirate", "Captain"],
  abilities: [
    shift(5),
    {
      effect: {
        chooser: "CONTROLLER",
        effect: {
          type: "move-to-location",
          character: {
            selector: "chosen",
            count: "all",
            owner: "you",
            zones: ["play"],
            cardTypes: ["character"],
          },
          location: {
            selector: "chosen",
            count: 1,
            owner: "you",
            zones: ["play"],
          },
          cost: "free",
          forEach: [
            {
              type: "gain-lore",
              amount: 1,
            },
          ],
        },
        type: "optional",
      },
      id: "cew-2",
      name: "GATHERING FORCES",
      text: "GATHERING FORCES When you play this character, you may move any number of your characters to the same location for free. Gain 1 lore for each character you moved.",
      trigger: {
        event: "play",
        on: "SELF",
        timing: "when",
      },
      type: "triggered",
    },
  ],
  i18n: moanaKakamoraLeaderDISPromoI18n,
};
