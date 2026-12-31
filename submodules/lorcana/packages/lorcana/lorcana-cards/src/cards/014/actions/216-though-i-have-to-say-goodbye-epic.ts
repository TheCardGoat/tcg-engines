import type { ActionCard } from "@tcg/lorcana-types";
import { thoughIHaveToSayGoodbyeEpicI18n } from "./216-though-i-have-to-say-goodbye-epic.i18n";

export const thoughIHaveToSayGoodbyeEpic: ActionCard = {
  id: "yzm",
  canonicalId: "ci_XHF",
  slug: "lorcana-ci_XHF",
  printings: [
    {
      id: "set14-216-epic",
      artId: "ci_XHF-epic",
      setCode: "set14",
      collectorNumber: "216",
      rarity: "epic",
      imageUrl: "",
    },
  ],
  reprints: ["set14-131"],
  cardType: "action",
  name: "Though I Have to Say Goodbye",
  inkType: ["ruby"],
  franchise: "Coco",
  set: "014",
  cardNumber: 216,
  rarity: "epic",
  specialRarity: "epic",
  cost: 2,
  inkable: true,
  externalIds: {
    lorcast: "crd_cb3483bcb4ae44a387f752e6a54389ca",
    tcgPlayer: "722481",
  },
  text: "Put the top 3 cards of your deck into your discard. Chosen character gets +1 {S} this turn for each song card in your discard.",
  actionSubtype: "song",
  abilities: [
    {
      type: "action",
      text: "Put the top 3 cards of your deck into your discard. Chosen character gets +1 {S} this turn for each song card in your discard.",
      effect: {
        type: "sequence",
        steps: [
          {
            type: "mill",
            amount: 3,
            target: "CONTROLLER",
          },
          {
            type: "modify-stat",
            stat: "strength",
            modifier: {
              type: "filtered-count",
              filters: [{ type: "is-song" }],
              owner: "you",
              zones: ["discard"],
            },
            duration: "this-turn",
            target: {
              selector: "chosen",
              count: 1,
              owner: "any",
              zones: ["play"],
              cardTypes: ["character"],
            },
          },
        ],
      },
    },
  ],
  i18n: thoughIHaveToSayGoodbyeEpicI18n,
};
