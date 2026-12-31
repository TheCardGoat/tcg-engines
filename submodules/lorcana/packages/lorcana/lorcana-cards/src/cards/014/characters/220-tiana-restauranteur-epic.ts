import type { CharacterCard } from "@tcg/lorcana-types";
import { tianaRestauranteurEpicI18n } from "./220-tiana-restauranteur-epic.i18n";

export const tianaRestauranteurEpic: CharacterCard = {
  id: "Cyg",
  canonicalId: "ci_Imr",
  slug: "lorcana-ci_Imr",
  printings: [
    {
      id: "set14-220-epic",
      artId: "ci_Imr-epic",
      setCode: "set14",
      collectorNumber: "220",
      rarity: "epic",
      imageUrl: "",
    },
  ],
  reprints: ["set14-176"],
  cardType: "character",
  name: "Tiana",
  version: "Restauranteur",
  inkType: ["steel"],
  franchise: "Princess and the Frog",
  set: "014",
  cardNumber: 220,
  rarity: "epic",
  specialRarity: "epic",
  cost: 2,
  strength: 1,
  willpower: 4,
  lore: 1,
  inkable: true,
  externalIds: {
    lorcast: "crd_599976d87511406587d951816b6f5b8a",
    tcgPlayer: "722526",
  },
  text: [
    {
      title: "HANDPICKED",
      description:
        "When you play this character, you may draw a card, then choose and discard a card.",
    },
  ],
  classifications: ["Dreamborn", "Hero", "Princess"],
  abilities: [
    {
      id: "Imr-1",
      name: "Handpicked",
      type: "triggered",
      text: "Handpicked When you play this character, you may draw a card, then choose and discard a card.",
      trigger: {
        event: "play",
        on: "SELF",
        timing: "when",
      },
      effect: {
        type: "optional",
        chooser: "CONTROLLER",
        effect: {
          type: "sequence",
          steps: [
            {
              type: "draw",
              amount: 1,
              target: "CONTROLLER",
            },
            {
              type: "discard",
              amount: 1,
              chosen: true,
              target: "CONTROLLER",
            },
          ],
        },
      },
    },
  ],
  i18n: tianaRestauranteurEpicI18n,
};
