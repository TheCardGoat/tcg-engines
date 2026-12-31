import type { CharacterCard } from "@tcg/lorcana-types";
import { dalmatianPuppyTailWaggerI18n } from "./04e-dalmatian-puppy-tail-wagger.i18n";

export const dalmatianPuppyTailWagger: CharacterCard = {
  id: "jSl",
  canonicalId: "ci_kvV",
  slug: "lorcana-ci_kvV",
  printings: [
    {
      id: "set3-04e",
      artId: "set3-04e",
      setCode: "set3",
      collectorNumber: "4e",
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
    lorcast: "crd_69bb8a1a94dc429c91610c92a7108dbb",
    tcgPlayer: "532871",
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
