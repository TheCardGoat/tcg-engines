import type { CharacterCard } from "@tcg/lorcana-types";
import { hctorRiveraWorldwideSensationEnchantedI18n } from "./232-hector-rivera-worldwide-sensation-enchanted.i18n";

import type { ScryEffect } from "@tcg/lorcana-types";

import { shift } from "../../../helpers/abilities/shift";

const bigHitScry: ScryEffect = {
  type: "scry",
  amount: 3,
  destinations: [
    {
      zone: "hand",
      min: 0,
      max: 1,
      reveal: true,
      filter: {
        type: "song",
      },
    },
    {
      zone: "discard",
      remainder: true,
    },
  ],
};

export const hctorRiveraWorldwideSensationEnchanted: CharacterCard = {
  id: "Ago",
  canonicalId: "ci_etZ",
  slug: "lorcana-ci_etZ",
  printings: [
    {
      id: "set14-232-enchanted",
      artId: "ci_etZ-enchanted",
      setCode: "set14",
      collectorNumber: "232",
      rarity: "enchanted",
      imageUrl: "",
    },
  ],
  reprints: ["set14-106"],
  cardType: "character",
  name: "Héctor Rivera",
  version: "Worldwide Sensation",
  inkType: ["ruby"],
  franchise: "Coco",
  set: "014",
  cardNumber: 232,
  rarity: "enchanted",
  specialRarity: "enchanted",
  cost: 6,
  strength: 5,
  willpower: 5,
  lore: 2,
  inkable: true,
  externalIds: {
    lorcast: "crd_e0931f5fb3664ed59dc5c600e2e27845",
    tcgPlayer: "722456",
  },
  text: [
    {
      title: "Shift 4 {I}",
    },
    {
      title: "BIG HIT",
      description:
        "Whenever this character quests and whenever he sings a song for the first time each turn, look at the top 3 cards of your deck. You may reveal a song card and put it into your hand. Put the rest into your discard.",
    },
  ],
  classifications: ["Dreamborn", "Mentor"],
  abilities: [
    shift(4),
    {
      id: "etZ-1",
      name: "Big Hit",
      type: "triggered",
      text: "Big Hit Whenever this character quests, look at the top 3 cards of your deck. You may reveal a song card and put it into your hand. Put the rest into your discard.",
      trigger: {
        event: "quest",
        on: "SELF",
        timing: "whenever",
      },
      effect: bigHitScry,
    },
    {
      id: "etZ-2",
      name: "Big Hit",
      type: "triggered",
      text: "Big Hit Whenever this character sings a song for the first time each turn, look at the top 3 cards of your deck. You may reveal a song card and put it into your hand. Put the rest into your discard.",
      trigger: {
        event: "sing",
        on: "SELF",
        timing: "whenever",
        restrictions: [{ type: "first-time-each-turn" }],
      },
      effect: bigHitScry,
    },
  ],
  i18n: hctorRiveraWorldwideSensationEnchantedI18n,
};
