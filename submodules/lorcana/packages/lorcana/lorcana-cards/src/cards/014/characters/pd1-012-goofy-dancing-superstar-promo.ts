import type { CharacterCard } from "@tcg/lorcana-types";
import { goofyDancingSuperstarPD1PromoI18n } from "./pd1-012-goofy-dancing-superstar-promo.i18n";

import { shift } from "../../../helpers/abilities/shift";
import { singer } from "../../../helpers/abilities/singer";

export const goofyDancingSuperstarPD1Promo: CharacterCard = {
  id: "1Pt",
  canonicalId: "ci_Yuz",
  slug: "lorcana-ci_Yuz",
  printings: [
    {
      id: "set14-pd1-012-promo",
      artId: "ci_Yuz-promo",
      setCode: "set14",
      collectorNumber: "12",
      rarity: "promo",
      imageUrl: "",
    },
  ],
  reprints: ["set14-105"],
  cardType: "character",
  name: "Goofy",
  version: "Dancing Superstar",
  inkType: ["ruby"],
  franchise: "Goofy Movie",
  set: "014",
  cardNumber: 12,
  rarity: "special",
  specialRarity: "promo",
  cost: 5,
  strength: 5,
  willpower: 4,
  lore: 2,
  inkable: true,
  externalIds: {
    lorcast: "crd_d635730df878416c8cb022ce851a4edc",
    tcgPlayer: "722455",
  },
  text: [
    {
      title: "Shift 3 {I}",
    },
    {
      title: "Singer 6",
    },
    {
      title: "IN THE GROOVE",
      description:
        "Whenever this character quests, your other characters with Singer get +1 {L} this turn.",
    },
  ],
  classifications: ["Dreamborn", "Hero"],
  abilities: [
    shift(3),
    singer(6),
    {
      id: "ITG-1",
      name: "IN THE GROOVE",
      type: "triggered",
      text: "IN THE GROOVE Whenever this character quests, your other characters with Singer get +1 {L} this turn.",
      trigger: {
        event: "quest",
        on: "SELF",
        timing: "whenever",
      },
      effect: {
        type: "modify-stat",
        stat: "lore",
        modifier: 1,
        duration: "this-turn",
        target: {
          selector: "all",
          count: "all",
          owner: "you",
          zones: ["play"],
          cardTypes: ["character"],
          excludeSelf: true,
          filters: [{ type: "has-keyword", keyword: "Singer" }],
        },
      },
    },
  ],
  i18n: goofyDancingSuperstarPD1PromoI18n,
};
