import type { CharacterCard } from "@tcg/lorcana-types";
import { violetParrSuperResilientPD1PromoI18n } from "./pd1-019-violet-parr-super-resilient-promo.i18n";

import { resist } from "../../../helpers/abilities/resist";
import { shift } from "../../../helpers/abilities/shift";

export const violetParrSuperResilientPD1Promo: CharacterCard = {
  id: "gBd",
  canonicalId: "ci_Fqd",
  slug: "lorcana-ci_Fqd",
  printings: [
    {
      id: "set13-pd1-019-promo",
      artId: "ci_Fqd-promo",
      setCode: "set13",
      collectorNumber: "19",
      rarity: "promo",
      imageUrl: "",
    },
  ],
  reprints: ["set13-176"],
  cardType: "character",
  name: "Violet Parr",
  version: "Super Resilient",
  inkType: ["steel"],
  franchise: "Incredibles",
  set: "013",
  cardNumber: 19,
  rarity: "special",
  specialRarity: "promo",
  cost: 5,
  strength: 4,
  willpower: 4,
  lore: 2,
  inkable: true,
  externalIds: {
    lorcast: "crd_42efa28cb93746cf9a64e8b2929ef069",
    tcgPlayer: "704672",
  },
  text: [
    {
      title: "Shift 3 {I}",
    },
    {
      title: "Resist +1",
    },
    {
      title: "HEROIC SYNERGY",
      description:
        "Whenever you play this or another Hero character, you may draw a card, then choose and discard a card.",
    },
  ],
  classifications: ["Storyborn", "Super", "Hero"],
  abilities: [
    shift("Violet Parr", 3),
    resist(1),
    {
      id: "Fqd-3-self",
      type: "triggered",
      name: "HEROIC SYNERGY",
      text: "HEROIC SYNERGY Whenever you play this or another Hero character, you may draw a card, then choose and discard a card.",
      trigger: {
        event: "play",
        on: "SELF",
        timing: "whenever",
      },
      effect: {
        type: "optional",
        chooser: "CONTROLLER",
        effect: {
          type: "sequence",
          steps: [
            {
              type: "draw",
              amount: 1,
              target: "CONTROLLER",
            },
            {
              type: "discard",
              amount: 1,
              chosen: true,
              from: "hand",
              target: "CONTROLLER",
            },
          ],
        },
      },
    },
    {
      id: "Fqd-3-other",
      type: "triggered",
      name: "HEROIC SYNERGY",
      text: "HEROIC SYNERGY Whenever you play this or another Hero character, you may draw a card, then choose and discard a card.",
      trigger: {
        event: "play",
        on: {
          cardType: "character",
          classification: "Hero",
          controller: "you",
        },
        timing: "whenever",
      },
      effect: {
        type: "optional",
        chooser: "CONTROLLER",
        effect: {
          type: "sequence",
          steps: [
            {
              type: "draw",
              amount: 1,
              target: "CONTROLLER",
            },
            {
              type: "discard",
              amount: 1,
              chosen: true,
              from: "hand",
              target: "CONTROLLER",
            },
          ],
        },
      },
    },
  ],
  i18n: violetParrSuperResilientPD1PromoI18n,
};
