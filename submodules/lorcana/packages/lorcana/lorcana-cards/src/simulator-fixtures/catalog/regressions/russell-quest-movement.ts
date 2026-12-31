import { mickeyMouseTrueFriend } from "@tcg/lorcana-cards/cards/001";
import { flotillaCoconutArmada } from "@tcg/lorcana-cards/cards/006";
import {
  rapunzelsTowerTakenByTheVine,
  russellJuniorWildernessExplorer,
} from "@tcg/lorcana-cards/cards/013";
import { createFixture } from "../fixture-factory.js";

export const russellQuestMovementRegression = createFixture({
  id: "russell-quest-movement",
  name: "Russell quests and moves with another character",
  description:
    "Russell and Mickey start at Flotilla. Quest with Russell, choose Mickey and Rapunzel's Tower, and move both to the chosen destination without ready ink.",
  skipPreGame: true,
  seed: "russell-quest-movement-2026-10-19",
  playerOne: {
    play: [
      {
        card: russellJuniorWildernessExplorer,
        isDrying: false,
        atLocation: flotillaCoconutArmada,
      },
      { card: mickeyMouseTrueFriend, atLocation: flotillaCoconutArmada },
      flotillaCoconutArmada,
      rapunzelsTowerTakenByTheVine,
    ],
    deck: 10,
  },
  playerTwo: {
    deck: 10,
  },
});
