import type { CharacterCard } from "@tcg/lorcana-types";
import { kingLouieIceCreamVirtuosoI18n } from "./141-king-louie-ice-cream-virtuoso.i18n";

import { support } from "../../../helpers/abilities";

export const kingLouieIceCreamVirtuoso: CharacterCard = {
  id: "1Eu",
  canonicalId: "ci_1Eu",
  slug: "lorcana-ci_1Eu",
  printings: [
    {
      id: "set14-141",
      artId: "set14-141",
      setCode: "set14",
      collectorNumber: "141",
      rarity: "common",
      imageUrl: "",
    },
  ],
  reprints: ["set14-141"],
  cardType: "character",
  name: "King Louie",
  version: "Ice Cream Virtuoso",
  inkType: ["sapphire"],
  franchise: "Talespin",
  set: "014",
  cardNumber: 141,
  rarity: "common",
  cost: 3,
  strength: 1,
  willpower: 4,
  lore: 2,
  inkable: true,
  externalIds: {
    lorcast: "crd_468d6f8111e449f8a8abd39503245b40",
    tcgPlayer: "722491",
  },
  text: "Support",
  classifications: ["Storyborn", "Ally", "King"],
  abilities: [support],
  i18n: kingLouieIceCreamVirtuosoI18n,
};
