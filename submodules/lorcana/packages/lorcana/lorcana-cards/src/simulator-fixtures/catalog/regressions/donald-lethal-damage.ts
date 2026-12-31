import {
  heiheiBoatSnack,
  liloMakingAWish,
  mickeyMouseBraveLittleTailor,
} from "@tcg/lorcana-cards/cards/001";
import {
  donaldDuckFredHoneywell,
  jiminyCricketGhostOfChristmasPast,
} from "@tcg/lorcana-cards/cards/011";
import { darkwingDuckShadowySuperhero } from "@tcg/lorcana-cards/cards/013";
import { createFixture } from "../fixture-factory.js";

export const donaldLethalDamageRegression = createFixture({
  id: "donald-lethal-damage",
  name: "Donald remembers cards under Jiminy after lethal effect damage",
  description:
    "Play Darkwing Duck and deal one damage to Jiminy, who already has three damage and two cards under him. Donald's WELL WISHES must offer Player Two two cards after Jiminy is banished.",
  seed: "donald-lethal-damage-2026-10-19",
  skipPreGame: true,
  timeControl: { mode: "none" },
  playerOne: {
    hand: [darkwingDuckShadowySuperhero],
    inkwell: 3,
    deck: [heiheiBoatSnack, heiheiBoatSnack],
  },
  playerTwo: {
    play: [
      donaldDuckFredHoneywell,
      {
        card: jiminyCricketGhostOfChristmasPast,
        damage: 3,
        cardsUnder: [heiheiBoatSnack, liloMakingAWish],
      },
    ],
    deck: [
      mickeyMouseBraveLittleTailor,
      mickeyMouseBraveLittleTailor,
      mickeyMouseBraveLittleTailor,
    ],
  },
});
