import type { LeaderCard } from "@tcg/op-types";
import { op09MarshallDTeach081I18n } from "./op09-081-marshall-d-teach.i18n.ts";

export const op09MarshallDTeach081: LeaderCard = {
  id: "OP09-081",
  canonicalId: "OP09-081",
  slug: "marshall-d-teach/op09-081",
  name: "Marshall.D.Teach",
  printings: [
    {
      id: "OP09-081",
      artId: "OP09-081",
      setCode: "OP09",
      collectorNumber: "081",
      rarity: "L",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP09-081.jpg",
    },
    {
      id: "OP09-081_p1",
      artId: "OP09-081_p1",
      setCode: "OP09",
      collectorNumber: "081",
      rarity: "L",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP09-081_p1.jpg",
    },
    {
      id: "OP09-081_p2",
      artId: "OP09-081_p2",
      setCode: "OP09",
      collectorNumber: "081",
      rarity: "L",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/OP09-081_p2.png",
    },
  ],
  cardType: "leader",
  color: ["black"],
  rarity: "L",
  setId: "OP09",
  power: 5000,
  life: 5,
  traits: ["The Four Emperors", "Blackbeard Pirates"],
  attribute: "special",
  effect:
    "Your [On Play] effects are negated.\n[Activate: Main] You may trash 1 card from your hand: Your opponent's [On Play] effects are negated until the end of your opponent's next turn.",
  effects: {
    effects: [
      {
        trigger: "activateMain",
        costs: [
          {
            cost: "trashFromHand",
            amount: 1,
          },
        ],
        actions: [
          {
            action: "negatePlayerEffects",
            player: "opponent",
            duration: "untilEndOfOpponentNextTurn",
            effectTypes: ["onPlay"],
          },
        ],
        optional: true,
      },
    ],
    permanentEffects: [
      {
        actions: [
          {
            action: "negatePlayerEffects",
            player: "self",
            duration: "permanent",
            effectTypes: ["onPlay"],
          },
        ],
      },
    ],
  },
  i18n: op09MarshallDTeach081I18n,
};
