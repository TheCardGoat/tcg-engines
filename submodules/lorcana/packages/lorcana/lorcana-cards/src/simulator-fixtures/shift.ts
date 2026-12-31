import type { LorcanaBoardFixture } from "./types";
import {
  friendsOnTheOtherSide,
  genieOnTheJob,
  geniePowersUnleashed,
  hakunaMatata,
  reflection,
} from "../cards/001";
import { diabloFaithfulPet } from "../cards/003";
import {
  aladdinBraveRescuer,
  aladdinResoluteSwordsman,
  diabloDevotedHerald,
  flotsamJetsamEntanglingEels,
  flotsamUrsulasBaby,
  hiddenCoveTranquilHaven,
  jetsamUrsulasBaby,
  ursulaEricsBride,
  ursulaVanessa,
} from "../cards/004";
import {
  clarabelleClumsyGuest,
  clarabelleLightOnHerHoovesEnchanted,
  moanaDeterminedExplorer,
} from "../cards/005";
import { chipFriendIndeed, chipNDaleRecoveryRangers } from "../cards/006";
import { baymaxGiantRobot, thunderboltWonderDog } from "../cards/007";
import { dalmatianPuppyTailWagger, daleBumbler } from "../cards/008";
import { balooCarefreeBear, balooLaidbackBear } from "../cards/010";
import { aladdinGenieMischievousPals } from "../cards/013";

export const shiftFixture = {
  id: "shift",
  name: "Shift",
  description:
    "Testing shift UI: Universal Shift, Puppy Shift, discard-cost Shift, named Shift with multiple target names, and Set 13 Aladdin or Genie Shift",
  skipPreGame: true,
  playerOne: {
    inkwell: 20,
    hand: [
      baymaxGiantRobot,
      thunderboltWonderDog,
      diabloDevotedHerald,
      ursulaEricsBride,
      clarabelleLightOnHerHoovesEnchanted,
      balooCarefreeBear,
      geniePowersUnleashed,
      chipNDaleRecoveryRangers,
      aladdinBraveRescuer,
      aladdinGenieMischievousPals,
      flotsamJetsamEntanglingEels,
      reflection,
      hakunaMatata,
      hiddenCoveTranquilHaven,
      friendsOnTheOtherSide,
    ],
    play: [
      dalmatianPuppyTailWagger,
      diabloFaithfulPet,
      ursulaVanessa,
      clarabelleClumsyGuest,
      balooLaidbackBear,
      genieOnTheJob,
      chipFriendIndeed,
      daleBumbler,
      moanaDeterminedExplorer,
      aladdinResoluteSwordsman,
      flotsamUrsulasBaby,
      jetsamUrsulasBaby,
    ],
    deck: [reflection, hakunaMatata],
  },
  playerTwo: {
    hand: [reflection, hakunaMatata],
    play: [],
    deck: [hakunaMatata, reflection],
  },
} satisfies LorcanaBoardFixture;
