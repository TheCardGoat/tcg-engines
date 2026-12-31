import type { CharacterCard } from "@tcg/op-types";
import { op17EdwardNewgate040I18n } from "./op17-040-edward-newgate.i18n.ts";

export const op17EdwardNewgate040: CharacterCard = {
  id: "OP17-040",
  canonicalId: "OP17-040",
  slug: "edward-newgate/op17-040",
  name: "Edward.Newgate",
  printings: [
    {
      id: "OP17-040",
      artId: "OP17-040",
      setCode: "OP17",
      collectorNumber: "040",
      rarity: "R",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP17-040_s3hL0bE.jpg",
      label: "Edward.Newgate (040)",
    },
    {
      id: "OP17-040_p1",
      artId: "OP17-040",
      setCode: "OP17",
      collectorNumber: "040",
      rarity: "TR",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP17-040_M36tFKB.jpg",
      label: "Edward.Newgate (040) (TR)",
    },
    {
      id: "OP17-040_p2",
      artId: "OP17-040_p2",
      setCode: "OP17",
      collectorNumber: "040",
      rarity: "SP",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/OP17-040_p2.png",
    },
  ],
  cardType: "character",
  color: ["blue"],
  rarity: "R",
  setId: "OP17",
  cost: 6,
  power: 8000,
  traits: ["Rocks Pirates"],
  attribute: "special",
  effect:
    '[On Play] Draw 1 card.\n[Once Per Turn] When your Leader with a type including "Rocks Pirates" attacks or is attacked, you may trash 1 card from your hand to activate this effect. Your Leader gains +3000 power during this battle.',
  effects: {
    effects: [
      {
        trigger: "onYourAttack",
        eventFilter: { filters: [{ filter: "cardCategory", value: "leader" }] },
        conditions: [{ condition: "leaderTrait", trait: "Rocks Pirates", match: "includes" }],
        optional: true,
        oncePerTurn: true,
        oncePerTurnKey: "rocks-leader-attacks-or-is-attacked",
        costs: [{ cost: "trashFromHand", amount: 1 }],
        actions: [
          {
            action: "modifyPower",
            target: { player: "self", zones: ["leader"], count: { amount: 1 } },
            value: 3000,
            duration: "thisBattle",
          },
        ],
      },
      {
        trigger: "onOpponentAttack",
        eventFilter: { targetFilters: [{ filter: "cardCategory", value: "leader" }] },
        conditions: [{ condition: "leaderTrait", trait: "Rocks Pirates", match: "includes" }],
        optional: true,
        oncePerTurn: true,
        oncePerTurnKey: "rocks-leader-attacks-or-is-attacked",
        costs: [{ cost: "trashFromHand", amount: 1 }],
        actions: [
          {
            action: "modifyPower",
            target: { player: "self", zones: ["leader"], count: { amount: 1 } },
            value: 3000,
            duration: "thisBattle",
          },
        ],
      },
      {
        trigger: "onPlay",
        actions: [
          {
            action: "draw",
            player: "self",
            amount: 1,
          },
        ],
      },
    ],
  },
  i18n: op17EdwardNewgate040I18n,
};
