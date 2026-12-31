import type { ActionCard } from "@tcg/lorcana-types";
import { standOutC2ChallengeI18n } from "./c2-011-stand-out-challenge.i18n";

export const standOutC2Challenge: ActionCard = {
  id: "osK",
  canonicalId: "ci_h90",
  slug: "lorcana-ci_h90",
  printings: [
    {
      id: "set9-c2-011-challenge",
      artId: "ci_h90-challenge",
      setCode: "set9",
      collectorNumber: "11",
      rarity: "challenge",
      imageUrl: "",
    },
  ],
  reprints: ["set9-094"],
  cardType: "action",
  name: "Stand Out",
  inkType: ["emerald"],
  franchise: "Goofy Movie",
  set: "009",
  cardNumber: 11,
  rarity: "special",
  specialRarity: "challenge",
  cost: 3,
  inkable: true,
  externalIds: {
    lorcast: "crd_d0049d68c901455c94c76afdd99a2745",
    tcgPlayer: "647675",
  },
  text: "Chosen character gets +3 {S} and gains Evasive until the start of your next turn.",
  actionSubtype: "song",
  abilities: [
    {
      type: "action",
      effect: {
        type: "sequence",
        steps: [
          {
            type: "modify-stat",
            stat: "strength",
            modifier: 3,
            duration: "until-start-of-next-turn",
            target: {
              selector: "chosen",
              count: 1,
              owner: "any",
              zones: ["play"],
              cardTypes: ["character"],
            },
          },
          {
            type: "gain-keyword",
            keyword: "Evasive",
            duration: "until-start-of-next-turn",
            target: {
              ref: "previous-target",
            },
          },
        ],
      },
    },
  ],
  i18n: standOutC2ChallengeI18n,
};
