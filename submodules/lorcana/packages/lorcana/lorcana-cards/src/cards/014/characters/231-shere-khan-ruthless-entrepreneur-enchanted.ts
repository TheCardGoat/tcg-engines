import type { CharacterCard } from "@tcg/lorcana-types";
import { shereKhanRuthlessEntrepreneurEnchantedI18n } from "./231-shere-khan-ruthless-entrepreneur-enchanted.i18n";

export const shereKhanRuthlessEntrepreneurEnchanted: CharacterCard = {
  id: "fNE",
  canonicalId: "ci_kg0",
  slug: "lorcana-ci_kg0",
  printings: [
    {
      id: "set14-231-enchanted",
      artId: "ci_kg0-enchanted",
      setCode: "set14",
      collectorNumber: "231",
      rarity: "enchanted",
      imageUrl: "",
    },
  ],
  reprints: ["set14-083"],
  cardType: "character",
  name: "Shere Khan",
  version: "Ruthless Entrepreneur",
  inkType: ["emerald"],
  franchise: "Talespin",
  set: "014",
  cardNumber: 231,
  rarity: "enchanted",
  specialRarity: "enchanted",
  cost: 7,
  strength: 7,
  willpower: 4,
  lore: 1,
  inkable: false,
  externalIds: {
    lorcast: "crd_497014e038724e319b12e0135ba28e9b",
    tcgPlayer: "722433",
  },
  text: [
    {
      title: "QUIETLY RELEASED",
      description:
        "When you play this character, put chosen opposing character with 3 {S} or less on the bottom of their player's deck.",
    },
  ],
  classifications: ["Dreamborn", "Villain"],
  abilities: [
    {
      id: "kg0-1",
      name: "Quietly Released",
      type: "triggered",
      text: "Quietly Released When you play this character, put chosen opposing character with 3 {S} or less on the bottom of their player's deck.",
      trigger: {
        event: "play",
        on: "SELF",
        timing: "when",
      },
      effect: {
        type: "put-on-bottom",
        target: {
          selector: "chosen",
          count: 1,
          owner: "opponent",
          zones: ["play"],
          cardTypes: ["character"],
          filters: [{ type: "strength-comparison", comparison: "less-or-equal", value: 3 }],
        },
      },
    },
  ],
  i18n: shereKhanRuthlessEntrepreneurEnchantedI18n,
};
