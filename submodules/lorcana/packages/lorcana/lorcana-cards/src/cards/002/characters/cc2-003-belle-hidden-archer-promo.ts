import type { CharacterCard } from "@tcg/lorcana-types";
import { belleHiddenArcherCC2PromoI18n } from "./cc2-003-belle-hidden-archer-promo.i18n";

import { shift } from "../../../helpers/abilities/shift";

export const belleHiddenArcherCC2Promo: CharacterCard = {
  id: "Pvp",
  canonicalId: "ci_df2",
  slug: "lorcana-ci_df2",
  printings: [
    {
      id: "set2-cc2-003-promo",
      artId: "ci_df2-promo",
      setCode: "set2",
      collectorNumber: "3",
      rarity: "promo",
      imageUrl: "",
    },
  ],
  reprints: ["set2-072"],
  cardType: "character",
  name: "Belle",
  version: "Hidden Archer",
  inkType: ["emerald"],
  franchise: "Beauty and the Beast",
  set: "002",
  cardNumber: 3,
  rarity: "special",
  specialRarity: "promo",
  cost: 5,
  strength: 3,
  willpower: 3,
  lore: 3,
  inkable: false,
  externalIds: {
    lorcast: "crd_db68b32c197d4f808a46afc957338877",
    tcgPlayer: "516417",
  },
  text: [
    {
      title: "Shift 3",
    },
    {
      title: "THORNY ARROWS",
      description:
        "Whenever this character is challenged, the challenging character's player discards all cards in their hand.",
    },
  ],
  classifications: ["Floodborn", "Hero", "Princess"],
  abilities: [
    shift(3),
    {
      id: "cyn-2",
      name: "THORNY ARROWS",
      text: "THORNY ARROWS Whenever this character is challenged, the challenging character's player discards all cards in their hand.",
      type: "triggered",
      trigger: {
        event: "challenged",
        on: "SELF",
        timing: "whenever",
      },
      effect: {
        amount: "all",
        target: "CHALLENGING_PLAYER",
        type: "discard",
      },
    },
  ],
  i18n: belleHiddenArcherCC2PromoI18n,
};
