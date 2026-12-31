import type { EventCard } from "@tcg/op-types";
import { eb05LuffyNowSYourChance008I18n } from "./eb05-008-luffy-now-s-your-chance.i18n.ts";

export const eb05LuffyNowSYourChance008: EventCard = {
  id: "EB05-008",
  canonicalId: "EB05-008",
  slug: "luffy-now-s-your-chance/eb05-008",
  name: "Luffy, Now's Your Chance",
  printings: [
    {
      id: "EB05-008",
      artId: "EB05-008",
      setCode: "EB05",
      collectorNumber: "008",
      rarity: "C",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/EB05-008.png",
    },
  ],
  cardType: "event",
  color: ["red"],
  rarity: "C",
  setId: "EB05",
  cost: 1,
  traits: ["The Seven Warlords of the Sea", "Kuja Pirates"],
  effect:
    "[Main] You may give 1 active DON!! card to 1 of your Leader and reveal 2 red Event cards from your hand: Give up to 1 of your opponent's rested Characters −7000 power during this turn.\n[Counter] If you have no Characters with a cost of 5 or more, up to 1 of your Leader or up to 1 of your Characters gains +4000 power during this battle.",
  effects: {
    effects: [
      {
        trigger: "main",
        costs: [
          {
            cost: "giveDon",
            amount: 1,
            recipientZones: ["leader"],
            donState: "active",
          },
          {
            cost: "revealFromHand",
            amount: 2,
            filters: [
              {
                filter: "cardCategory",
                value: "event",
              },
              {
                filter: "color",
                value: "red",
              },
            ],
          },
        ],
        optional: true,
        actions: [
          {
            action: "modifyPower",
            target: {
              player: "opponent",
              zones: ["character"],
              count: {
                amount: 1,
                upTo: true,
              },
              filters: [
                {
                  filter: "state",
                  value: "rested",
                },
              ],
            },
            value: -7000,
            duration: "thisTurn",
          },
        ],
      },
      {
        trigger: "counter",
        conditions: [
          {
            condition: "notHasCard",
            player: "self",
            zone: "character",
            filters: [
              {
                filter: "cost",
                comparison: "gte",
                value: 5,
              },
            ],
          },
        ],
        actions: [
          {
            action: "modifyPower",
            target: {
              player: "self",
              zones: ["leader", "character"],
              count: {
                amount: 1,
                upTo: true,
              },
            },
            value: 4000,
            duration: "thisBattle",
          },
        ],
      },
    ],
  },
  i18n: eb05LuffyNowSYourChance008I18n,
};
