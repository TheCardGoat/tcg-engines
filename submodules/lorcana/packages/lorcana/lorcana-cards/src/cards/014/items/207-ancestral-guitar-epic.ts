import type { ItemCard } from "@tcg/lorcana-types";
import { ancestralGuitarEpicI18n } from "./207-ancestral-guitar-epic.i18n";

export const ancestralGuitarEpic: ItemCard = {
  id: "54y",
  canonicalId: "ci_6Lu",
  slug: "lorcana-ci_6Lu",
  printings: [
    {
      id: "set14-207-epic",
      artId: "ci_6Lu-epic",
      setCode: "set14",
      collectorNumber: "207",
      rarity: "epic",
      imageUrl: "",
    },
  ],
  reprints: ["set14-031"],
  cardType: "item",
  name: "Ancestral Guitar",
  inkType: ["amber"],
  franchise: "Coco",
  set: "014",
  cardNumber: 207,
  rarity: "epic",
  specialRarity: "epic",
  cost: 2,
  inkable: true,
  externalIds: {
    lorcast: "crd_2486b7e81831490bb896dcc168a5f31b",
    tcgPlayer: "722381",
  },
  text: [
    {
      title: "MUSICAL LEGACY",
      description: "When you play this item, draw a card.",
    },
    {
      title: "FROM THE HEART",
      description:
        "{E}, 1 {I} — Chosen character gains Singer and counts as having +2 cost to sing songs this turn.",
    },
  ],
  abilities: [
    {
      id: "6Lu-1",
      name: "Musical Legacy",
      type: "triggered",
      trigger: { event: "play", on: "SELF", timing: "when" },
      effect: {
        type: "draw",
        amount: 1,
        target: "CONTROLLER",
      },
      text: "Musical Legacy When you play this item, draw a card.",
    },
    {
      id: "6Lu-2",
      name: "From the Heart",
      type: "activated",
      cost: {
        exert: true,
        ink: 1,
      },
      effect: {
        type: "sequence",
        steps: [
          {
            type: "gain-keyword",
            keyword: "Singer",
            duration: "this-turn",
            target: "CHOSEN_CHARACTER",
          },
          {
            type: "modify-stat",
            stat: "singer-threshold",
            modifier: 2,
            duration: "this-turn",
            target: { ref: "previous-target" },
          },
        ],
      },
      text: "From the Heart {E}, 1 {I} — Chosen character gains Singer and counts as having +2 cost to sing songs this turn.",
    },
  ],
  i18n: ancestralGuitarEpicI18n,
};
