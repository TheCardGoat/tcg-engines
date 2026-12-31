import type { CharacterCard } from "@tcg/lorcana-types";
import { dalmatianPuppyTailWaggerI18n } from "./04b-dalmatian-puppy-tail-wagger.i18n";

export const dalmatianPuppyTailWagger: CharacterCard = {
  id: "9VQ",
  canonicalId: "ci_kvV",
  slug: "lorcana-ci_kvV",
  printings: [
    {
      id: "set3-04b",
      artId: "set3-04b",
      setCode: "set3",
      collectorNumber: "4b",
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
    lorcast: "crd_2ecfea1cd29e41618fda08362f460bdc",
    tcgPlayer: "532868",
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
