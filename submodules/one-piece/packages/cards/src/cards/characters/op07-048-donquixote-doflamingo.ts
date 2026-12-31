import type { CharacterCard } from "@tcg/op-types";
import { op07DonquixoteDoflamingo048I18n } from "./op07-048-donquixote-doflamingo.i18n.ts";

export const op07DonquixoteDoflamingo048: CharacterCard = {
  id: "OP07-048",
  canonicalId: "OP07-048",
  slug: "donquixote-doflamingo/op07-048",
  name: "Donquixote Doflamingo",
  printings: [
    {
      id: "OP07-048",
      artId: "OP07-048",
      setCode: "OP07",
      collectorNumber: "048",
      rarity: "UC",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP07-048.jpg",
    },
    {
      id: "OP07-048_p1",
      artId: "OP07-048_p1",
      setCode: "OP07",
      collectorNumber: "048",
      rarity: "UC",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/OP07-048_p1.png",
    },
  ],
  cardType: "character",
  color: ["blue"],
  rarity: "UC",
  setId: "OP07",
  cost: 3,
  power: 4000,
  traits: ["The Seven Warlords of the Sea", "Donquixote Pirates"],
  attribute: "special",
  effect:
    "[Activate:Main] [Once Per Turn] (2) (You may rest the specified number of DON!! cards in your cost area.): Reveal 1 card from the top of your deck. If that card is a [The Seven Warlords of the Sea] type Character card with a cost of 4 or less, you may play that card rested. Then, place the rest at the bottom of your deck.",
  effects: {
    effects: [
      {
        trigger: "activateMain",
        costs: [
          {
            cost: "restDon",
            amount: 2,
          },
        ],
        actions: [
          {
            action: "revealTopDeckCard",
            player: "self",
            conditional: {
              finalPosition: "bottom",
              filters: [
                {
                  filter: "cost",
                  comparison: "lte",
                  value: 4,
                },
                {
                  filter: "trait",
                  value: "The Seven Warlords of the Sea",
                  match: "exact",
                },
                {
                  filter: "cardCategory",
                  value: "character",
                },
              ],
              actions: [
                {
                  action: "play",
                  source: {
                    player: "self",
                    zone: "deck",
                  },
                  count: {
                    amount: 1,
                    upTo: true,
                  },
                  filters: [
                    {
                      filter: "cost",
                      comparison: "lte",
                      value: 4,
                    },
                    {
                      filter: "trait",
                      value: "The Seven Warlords of the Sea",
                      match: "exact",
                    },
                    {
                      filter: "cardCategory",
                      value: "character",
                    },
                  ],
                  topOnly: true,
                  playState: "rested",
                },
              ],
            },
            finalPosition: "top",
          },
        ],
        oncePerTurn: true,
      },
    ],
  },
  i18n: op07DonquixoteDoflamingo048I18n,
};
