import type { CharacterCard } from "@tcg/lorcana-types";
import { pepitaImeldasRightHandEnchantedI18n } from "./233-pepita-imeldas-right-hand-enchanted.i18n";

import { shift } from "../../../helpers/abilities/shift";

export const pepitaImeldasRightHandEnchanted: CharacterCard = {
  id: "YbT",
  canonicalId: "ci_6oW",
  slug: "lorcana-ci_6oW",
  printings: [
    {
      id: "set14-233-enchanted",
      artId: "ci_6oW-enchanted",
      setCode: "set14",
      collectorNumber: "233",
      rarity: "enchanted",
      imageUrl: "",
    },
  ],
  reprints: ["set14-119"],
  cardType: "character",
  name: "Pepita",
  version: "Imelda's Right Hand",
  inkType: ["ruby"],
  franchise: "Coco",
  set: "014",
  cardNumber: 233,
  rarity: "enchanted",
  specialRarity: "enchanted",
  cost: 5,
  strength: 4,
  willpower: 6,
  lore: 1,
  inkable: true,
  externalIds: {
    lorcast: "crd_f5a72d9f53114c55ac198d1c63dc86c3",
    tcgPlayer: "722469",
  },
  text: [
    {
      title: "Shift 3 {I}",
    },
    {
      title: "ANCESTRAL WISDOM",
      description:
        "While you have 10 or more cards in your discard, this character gets +2 {S} and +2 {L}.",
    },
  ],
  classifications: ["Storyborn", "Ally"],
  abilities: [
    shift(3),
    {
      id: "6oW-1",
      name: "Ancestral Wisdom",
      type: "static",
      text: "Ancestral Wisdom While you have 10 or more cards in your discard, this character gets +2 {S}.",
      condition: {
        type: "resource-count",
        what: "cards-in-discard",
        controller: "you",
        comparison: "greater-or-equal",
        value: 10,
      },
      effect: {
        type: "modify-stat",
        stat: "strength",
        modifier: 2,
        target: "SELF",
      },
    },
    {
      id: "6oW-2",
      name: "Ancestral Wisdom",
      type: "static",
      text: "Ancestral Wisdom While you have 10 or more cards in your discard, this character gets +2 {L}.",
      condition: {
        type: "resource-count",
        what: "cards-in-discard",
        controller: "you",
        comparison: "greater-or-equal",
        value: 10,
      },
      effect: {
        type: "modify-stat",
        stat: "lore",
        modifier: 2,
        target: "SELF",
      },
    },
  ],
  i18n: pepitaImeldasRightHandEnchantedI18n,
};
