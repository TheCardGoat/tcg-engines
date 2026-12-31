import type { CharacterCard } from "@tcg/lorcana-types";
import { maleficentMonstrousDragonP1PromoI18n } from "./p1-005-maleficent-monstrous-dragon-promo.i18n";

export const maleficentMonstrousDragonP1Promo: CharacterCard = {
  id: "N2w",
  canonicalId: "ci_C6t",
  slug: "lorcana-ci_C6t",
  printings: [
    {
      id: "set1-p1-005-promo",
      artId: "ci_C6t-promo",
      setCode: "set1",
      collectorNumber: "5",
      rarity: "promo",
      imageUrl: "",
    },
  ],
  reprints: ["set1-113", "set9-108"],
  cardType: "character",
  name: "Maleficent",
  version: "Monstrous Dragon",
  inkType: ["ruby"],
  franchise: "Sleeping Beauty",
  set: "001",
  cardNumber: 5,
  rarity: "special",
  specialRarity: "promo",
  cost: 9,
  strength: 7,
  willpower: 5,
  lore: 2,
  inkable: true,
  externalIds: {
    lorcast: "crd_331c3ce2f2a74490acc4b2bec16a0ad9",
    tcgPlayer: "650046",
  },
  text: [
    {
      title: "DRAGON FIRE",
      description: "When you play this character, you may banish chosen character.",
    },
  ],
  classifications: ["Storyborn", "Villain", "Dragon"],
  abilities: [
    {
      effect: {
        chooser: "CONTROLLER",
        effect: {
          target: {
            selector: "chosen",
            count: 1,
            owner: "any",
            zones: ["play"],
            cardTypes: ["character"],
          },
          type: "banish",
        },
        type: "optional",
      },
      id: "19f-1",
      name: "DRAGON FIRE",
      text: "DRAGON FIRE When you play this character, you may banish chosen character.",
      trigger: {
        event: "play",
        on: "SELF",
        timing: "when",
      },
      type: "triggered",
    },
  ],
  i18n: maleficentMonstrousDragonP1PromoI18n,
};
