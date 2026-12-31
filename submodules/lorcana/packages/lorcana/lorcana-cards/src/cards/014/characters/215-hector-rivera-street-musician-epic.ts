import type { CharacterCard } from "@tcg/lorcana-types";
import { hctorRiveraStreetMusicianEpicI18n } from "./215-hector-rivera-street-musician-epic.i18n";

import { singer } from "../../../helpers/abilities/singer";

export const hctorRiveraStreetMusicianEpic: CharacterCard = {
  id: "K0n",
  canonicalId: "ci_sWk",
  slug: "lorcana-ci_sWk",
  printings: [
    {
      id: "set14-215-epic",
      artId: "ci_sWk-epic",
      setCode: "set14",
      collectorNumber: "215",
      rarity: "epic",
      imageUrl: "",
    },
  ],
  reprints: ["set14-117"],
  cardType: "character",
  name: "Héctor Rivera",
  version: "Street Musician",
  inkType: ["ruby"],
  franchise: "Coco",
  set: "014",
  cardNumber: 215,
  rarity: "epic",
  specialRarity: "epic",
  cost: 1,
  strength: 2,
  willpower: 1,
  lore: 1,
  inkable: true,
  externalIds: {
    lorcast: "crd_bbcaea8f137843f088aef681b113a953",
    tcgPlayer: "722467",
  },
  text: [
    {
      title: "Singer 2",
    },
    {
      title: "STRIKE A CHORD",
      description:
        "When you play this character, you may put the top card of your deck into your discard.",
    },
  ],
  classifications: ["Storyborn", "Mentor"],
  abilities: [
    singer(2),
    {
      id: "sWk-1",
      name: "Strike a Chord",
      type: "triggered",
      text: "Strike a Chord When you play this character, you may put the top card of your deck into your discard.",
      trigger: {
        event: "play",
        on: "SELF",
        timing: "when",
      },
      effect: {
        type: "optional",
        chooser: "CONTROLLER",
        effect: {
          type: "mill",
          amount: 1,
          target: "CONTROLLER",
        },
      },
    },
  ],
  i18n: hctorRiveraStreetMusicianEpicI18n,
};
