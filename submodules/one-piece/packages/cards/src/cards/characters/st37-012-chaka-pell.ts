import type { CharacterCard } from "@tcg/op-types";
import { st37ChakaPell012I18n } from "./st37-012-chaka-pell.i18n.ts";

export const st37ChakaPell012: CharacterCard = {
  id: "ST37-012",
  canonicalId: "ST37-012",
  slug: "chaka-pell/st37-012",
  name: "Chaka & Pell",
  printings: [
    {
      id: "ST37-012",
      artId: "ST37-012",
      setCode: "ST37",
      collectorNumber: "012",
      rarity: "C",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/ST37-012.png",
    },
    {
      id: "ST37-012_p1",
      artId: "ST37-012_p1",
      setCode: "ST37",
      collectorNumber: "012",
      rarity: "C",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/ST37-012_p1.png",
    },
  ],
  cardType: "character",
  color: ["blue"],
  rarity: "C",
  setId: "ST37",
  cost: 5,
  power: 6000,
  traits: ["Alabasta"],
  attribute: "slash",
  effect:
    "[Rush] (This card can attack on the turn in which it is played.)\n[On Your Opponent's Attack] [Once Per Turn] You may trash 1 card from your hand: If your Leader has the {Alabasta} type, make this Character the new target of the attack.",
  effects: {
    keywords: ["rush"],
    effects: [
      {
        trigger: "onOpponentAttack",
        optional: true,
        oncePerTurn: true,
        costs: [{ cost: "trashFromHand", amount: 1 }],
        actions: [
          {
            action: "changeBattleTarget",
            target: { player: "self", zones: ["character"], count: { amount: 1 }, self: true },
            condition: { condition: "leaderTrait", trait: "Alabasta", match: "exact" },
          },
        ],
      },
    ],
  },
  i18n: st37ChakaPell012I18n,
};
