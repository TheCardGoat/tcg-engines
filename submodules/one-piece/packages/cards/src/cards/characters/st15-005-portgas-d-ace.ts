import type { CharacterCard } from "@tcg/op-types";
import { st15PortgasDAce005I18n } from "./st15-005-portgas-d-ace.i18n.ts";

export const st15PortgasDAce005: CharacterCard = {
  id: "ST15-005",
  canonicalId: "ST15-005",
  slug: "portgas-d-ace/st15-005",
  name: "Portgas.D.Ace",
  printings: [
    {
      id: "ST15-005",
      artId: "ST15-005_p5",
      setCode: "ST15",
      collectorNumber: "005",
      rarity: "SR",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/ST15-005_p5_aT6zwMj.jpg",
      label: "Portgas.D.Ace (SP)",
    },
    {
      id: "ST15-005_p1",
      artId: "ST15-005_p1",
      setCode: "ST15",
      collectorNumber: "005",
      rarity: "SR",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/ST15-005_p1.png",
    },
    {
      id: "ST15-005_p2",
      artId: "ST15-005_p2",
      setCode: "ST15",
      collectorNumber: "005",
      rarity: "SR",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/ST15-005_p2.png",
    },
    {
      id: "ST15-005_p3",
      artId: "ST15-005_p3",
      setCode: "ST15",
      collectorNumber: "005",
      rarity: "SR",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/ST15-005_p3.png",
    },
    {
      id: "ST15-005_p4",
      artId: "ST15-005_p4",
      setCode: "ST15",
      collectorNumber: "005",
      rarity: "SR",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/ST15-005_p4.png",
    },
    {
      id: "ST15-005_p5",
      artId: "ST15-005_p5",
      setCode: "ST15",
      collectorNumber: "005",
      rarity: "SP",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/ST15-005_p5.png",
    },
  ],
  cardType: "character",
  color: ["red"],
  rarity: "SR",
  setId: "ST15",
  cost: 5,
  power: 6000,
  counter: 1000,
  traits: ["Whitebeard Pirates"],
  attribute: "special",
  effect:
    "If your Leader's type includes \"Whitebeard Pirates\", this Character gains [Rush](This card can attack on the turn in which it is played.)[Once Per Turn] If this Character would be removed from the field by your opponent's effect, you may give this Character -2000 power during this turn instead.",
  effects: {
    permanentEffects: [
      {
        conditions: [{ condition: "leaderTrait", trait: "Whitebeard Pirates", match: "includes" }],
        actions: [
          {
            action: "grantKeyword",
            target: { player: "self", zones: ["character"], count: { amount: 1 }, self: true },
            keyword: "rush",
            duration: "permanent",
          },
        ],
      },
    ],
    replacementEffects: [
      {
        replacedEvent: "removeFromField",
        source: "opponentEffect",
        oncePerTurn: true,
        eventFilter: { targetSelf: true },
        replacementAction: {
          action: "modifyPower",
          target: {
            player: "self",
            zones: ["character"],
            count: {
              amount: 1,
            },
            self: true,
          },
          value: -2000,
          duration: "thisTurn",
        },
      },
    ],
  },
  i18n: st15PortgasDAce005I18n,
};
