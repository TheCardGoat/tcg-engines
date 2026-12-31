import type { ActionCard } from "@tcg/lorcana-types";
import { rememberMeEnchantedI18n } from "./225-remember-me-enchanted.i18n";

import { singTogether } from "../../../helpers/abilities";

export const rememberMeEnchanted: ActionCard = {
  id: "6Vi",
  canonicalId: "ci_v5B",
  slug: "lorcana-ci_v5B",
  printings: [
    {
      id: "set14-225-enchanted",
      artId: "ci_v5B-enchanted",
      setCode: "set14",
      collectorNumber: "225",
      rarity: "enchanted",
      imageUrl: "",
    },
  ],
  reprints: ["set14-029"],
  cardType: "action",
  name: "Remember Me",
  inkType: ["amber"],
  franchise: "Coco",
  set: "014",
  cardNumber: 225,
  rarity: "enchanted",
  specialRarity: "enchanted",
  cost: 6,
  inkable: true,
  externalIds: {
    lorcast: "crd_fdadb83a1b0b49f8b0931d6837fb27b7",
    tcgPlayer: "722379",
  },
  text: [
    {
      title: "Sing Together 6",
      description:
        "(Any number of your or your teammates' characters with total cost 6 or more may {E} to sing this song for free.)",
    },
    {
      title:
        "For the rest of this turn, you may play characters from your discard. If you do, they enter play exerted and you can't play characters with the same name as characters you played this way this turn.",
    },
  ],
  actionSubtype: "song",
  abilities: [
    singTogether(6),
    {
      type: "action",
      text: "For the rest of this turn, you may play characters from your discard. If you do, they enter play exerted and you can't play characters with the same name as characters you played this way this turn.",
      effect: {
        type: "enable-play-from-discard",
        cardType: "character",
        duration: "this-turn",
        entersExerted: true,
        scope: "all-cards",
        uniqueByName: true,
      },
    },
  ],
  i18n: rememberMeEnchantedI18n,
};
