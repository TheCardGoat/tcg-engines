import type { LeaderCard } from "@tcg/op-types";
import { op05MonkeyDLuffy060I18n } from "./op05-060-monkey-d-luffy.i18n.ts";

export const op05MonkeyDLuffy060: LeaderCard = {
  id: "OP05-060",
  canonicalId: "OP05-060",
  slug: "monkey-d-luffy/op05-060",
  name: "Monkey.D.Luffy",
  printings: [
    {
      id: "OP05-060",
      artId: "OP05-060",
      setCode: "OP05",
      collectorNumber: "060",
      rarity: "L",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP05-060.jpg",
    },
    {
      id: "OP05-060_p1",
      artId: "OP05-060_p1",
      setCode: "OP05",
      collectorNumber: "060",
      rarity: "L",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP05-060_p1.jpg",
    },
    {
      id: "OP05-060_p4",
      artId: "OP05-060_p4",
      setCode: "OP05",
      collectorNumber: "060",
      rarity: "L",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP05-060_p4.jpg",
      label: "Monkey.D.Luffy (SPR)",
    },
    {
      id: "OP05-060_p2",
      artId: "OP05-060_p2",
      setCode: "OP05",
      collectorNumber: "060",
      rarity: "L",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/OP05-060_p2.png",
    },
    {
      id: "OP05-060_p3",
      artId: "OP05-060_p3",
      setCode: "OP05",
      collectorNumber: "060",
      rarity: "L",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/OP05-060_p3.png",
    },
  ],
  cardType: "leader",
  color: ["purple"],
  rarity: "L",
  setId: "OP05",
  power: 5000,
  life: 5,
  traits: ["Straw Hat Crew"],
  attribute: "strike",

  effect:
    "[Activate:Main][Once Per Turn] You may add 1 card from the top of your Life cards to your hand: If you have 0 or 3 or more DON!! cards on your field, add up to 1 DON!! card from your DON!! deck and set it as active.",
  effects: {
    effects: [
      {
        trigger: "activateMain",
        costs: [
          {
            cost: "addLifeToHand",
            amount: 1,
            position: "top",
          },
        ],
        actions: [
          {
            action: "addDon",
            count: {
              amount: 1,
              upTo: true,
            },
            state: "active",
            condition: {
              condition: "compound",
              operator: "or",
              conditions: [
                {
                  condition: "donFieldCount",
                  player: "self",
                  comparison: "eq",
                  value: 0,
                },
                {
                  condition: "donFieldCount",
                  player: "self",
                  comparison: "gte",
                  value: 3,
                },
              ],
            },
          },
        ],
        optional: true,
        oncePerTurn: true,
      },
    ],
  },
  i18n: op05MonkeyDLuffy060I18n,
};
