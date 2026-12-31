import type { CharacterCard } from "@tcg/lorcana-types";
import { dalmatianPuppyTailWaggerI18n } from "./04a-dalmatian-puppy-tail-wagger.i18n";

export const dalmatianPuppyTailWagger: CharacterCard = {
  id: "iiq",
  canonicalId: "ci_kvV",
  slug: "lorcana-ci_kvV",
  printings: [
    {
      id: "set3-04a",
      artId: "set3-04a",
      setCode: "set3",
      collectorNumber: "4a",
      rarity: "common",
      imageUrl: "",
    },
  ],
  reprints: ["set3-04a", "set3-04b", "set3-04c", "set3-04d", "set3-04e", "set8-038"],
  cardType: "character",
  name: "Dalmatian Puppy",
  version: "Tail Wagger",
  inkType: ["amber"],
  franchise: "101 Dalmatians",
  set: "003",
  cardNumber: 4,
  rarity: "common",
  cardCopyLimit: 99,
  cost: 2,
  strength: 2,
  willpower: 3,
  lore: 1,
  inkable: true,
  externalIds: {
    lorcast: "crd_97f8be5e176144378d58823c6f9c29c7",
    tcgPlayer: "532867",
  },
  text: [
    {
      title: "WHERE DID THEY ALL COME FROM?",
      description: "You may have up to 99 copies of Dalmatian Puppy — Tail Wagger in your deck.",
    },
  ],
  classifications: ["Storyborn", "Puppy"],
  i18n: dalmatianPuppyTailWaggerI18n,
};
