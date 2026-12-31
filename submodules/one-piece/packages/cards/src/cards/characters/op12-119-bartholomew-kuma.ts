import type { CharacterCard } from "@tcg/op-types";
import { op12BartholomewKuma119I18n } from "./op12-119-bartholomew-kuma.i18n.ts";

export const op12BartholomewKuma119: CharacterCard = {
  id: "OP12-119",
  canonicalId: "OP12-119",
  slug: "bartholomew-kuma/op12-119",
  name: "Bartholomew Kuma",
  printings: [
    {
      id: "OP12-119",
      artId: "OP12-119",
      setCode: "OP12",
      collectorNumber: "119",
      rarity: "SEC",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP12-119_vJJeaeL.jpg",
    },
    {
      id: "OP12-119_p1",
      artId: "OP12-119_p1",
      setCode: "OP12",
      collectorNumber: "119",
      rarity: "SEC",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP12-119_p1_u0RIZJm.jpg",
    },
    {
      id: "OP12-119_p2",
      artId: "OP12-119_p2",
      setCode: "OP12",
      collectorNumber: "119",
      rarity: "SEC",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/OP12-119_p2.png",
    },
  ],
  cardType: "character",
  color: ["yellow"],
  rarity: "SEC",
  setId: "OP12",
  cost: 6,
  power: 7000,
  counter: 1000,
  traits: ["The Seven Warlords of the Sea", "Revolutionary Army"],
  attribute: "strike",
  effect:
    "[On Play] You may trash 1 card from your hand: Add up to 1 card from the top of your deck to the top of your Life cards. Then, this Character gains +2 cost until the end of your opponent's next End Phase.\n[Opponent's Turn] [On K.O.] Add up to 1 card from the top of your deck to the top of your Life cards.",
  effects: {
    effects: [
      {
        trigger: "onPlay",
        costs: [
          {
            cost: "trashFromHand",
            amount: 1,
          },
        ],
        actions: [
          {
            action: "addToLife",
            target: {
              player: "self",
              zones: ["deck"],
              count: {
                amount: 1,
                upTo: true,
              },
            },
            position: "top",
          },
          {
            action: "modifyCost",
            target: {
              player: "self",
              zones: ["character"],
              count: {
                amount: 1,
              },
              self: true,
            },
            value: 2,
            duration: "untilEndOfOpponentNextEndPhase",
          },
        ],
        optional: true,
      },
      {
        trigger: "onKo",
        conditions: [
          {
            condition: "turn",
            value: "opponent",
          },
        ],
        actions: [
          {
            action: "addToLife",
            target: {
              player: "self",
              zones: ["deck"],
              count: {
                amount: 1,
                upTo: true,
              },
            },
            position: "top",
          },
        ],
      },
    ],
  },
  i18n: op12BartholomewKuma119I18n,
};
