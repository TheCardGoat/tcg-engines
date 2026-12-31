import type { CharacterCard } from "@tcg/lorcana-types";
import { meilinLeeEcstaticFanEpicI18n } from "./214-meilin-lee-ecstatic-fan-epic.i18n";

import { singer } from "../../../helpers/abilities/singer";

export const meilinLeeEcstaticFanEpic: CharacterCard = {
  id: "NAO",
  canonicalId: "ci_qWA",
  slug: "lorcana-ci_qWA",
  printings: [
    {
      id: "set14-214-epic",
      artId: "ci_qWA-epic",
      setCode: "set14",
      collectorNumber: "214",
      rarity: "epic",
      imageUrl: "",
    },
  ],
  reprints: ["set14-123"],
  cardType: "character",
  name: "Meilin Lee",
  version: "Ecstatic Fan",
  inkType: ["ruby"],
  franchise: "Turning Red",
  set: "014",
  cardNumber: 214,
  rarity: "epic",
  specialRarity: "epic",
  cost: 3,
  strength: 3,
  willpower: 3,
  lore: 1,
  inkable: true,
  externalIds: {
    lorcast: "crd_3eefed3e6cb74547a889c71874b065b8",
    tcgPlayer: "722473",
  },
  text: [
    {
      title: "Singer 5",
    },
    {
      title: "SUPER STOKED",
      description:
        "Once during your turn, whenever you play a song, get 1 ink drop. (You may remove an ink drop to pay 1 {I}.)",
    },
  ],
  classifications: ["Storyborn", "Hero", "Red Panda"],
  abilities: [
    singer(5),
    {
      id: "qWA-1",
      name: "Super Stoked",
      type: "triggered",
      text: "Super Stoked Once during your turn, whenever you play a song, get 1 ink drop. (You may remove an ink drop to pay 1 {I}.)",
      trigger: {
        event: "play",
        on: {
          cardType: "song",
          controller: "you",
        },
        timing: "whenever",
        restrictions: [
          {
            type: "during-turn",
            whose: "your",
          },
          {
            type: "once-per-turn",
          },
        ],
      },
      effect: {
        type: "gain-ink-drop",
        amount: 1,
        target: "CONTROLLER",
      },
    },
  ],
  i18n: meilinLeeEcstaticFanEpicI18n,
};
