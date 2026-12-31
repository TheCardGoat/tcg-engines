import type { CharacterCard } from "@tcg/lorcana-types";
import { berliozTinyRascalPD1PromoI18n } from "./pd1-014-berlioz-tiny-rascal-promo.i18n";

export const berliozTinyRascalPD1Promo: CharacterCard = {
  id: "WfD",
  canonicalId: "ci_4NQ",
  slug: "lorcana-ci_4NQ",
  printings: [
    {
      id: "set14-pd1-014-promo",
      artId: "ci_4NQ-promo",
      setCode: "set14",
      collectorNumber: "14",
      rarity: "promo",
      imageUrl: "",
    },
  ],
  reprints: ["set14-186"],
  cardType: "character",
  name: "Berlioz",
  version: "Tiny Rascal",
  inkType: ["steel"],
  franchise: "Aristocats",
  set: "014",
  cardNumber: 14,
  rarity: "special",
  specialRarity: "promo",
  cost: 1,
  strength: 0,
  willpower: 1,
  lore: 1,
  inkable: true,
  externalIds: {
    lorcast: "crd_1d6f817a9ccd4cdcbd1cc89918f1c1c1",
    tcgPlayer: "722536",
  },
  text: [
    {
      title: "SHARP LITTLE CLAWS",
      description: "When you play this character, you may deal 1 damage to chosen character.",
    },
  ],
  classifications: ["Storyborn", "Ally"],
  abilities: [
    {
      id: "4NQ-1",
      name: "SHARP LITTLE CLAWS",
      type: "triggered",
      text: "SHARP LITTLE CLAWS When you play this character, you may deal 1 damage to chosen character.",
      trigger: {
        event: "play",
        on: "SELF",
        timing: "when",
      },
      effect: {
        type: "optional",
        chooser: "CONTROLLER",
        effect: {
          type: "deal-damage",
          amount: 1,
          target: {
            selector: "chosen",
            count: 1,
            owner: "any",
            zones: ["play"],
            cardTypes: ["character"],
          },
        },
      },
    },
  ],
  i18n: berliozTinyRascalPD1PromoI18n,
};
