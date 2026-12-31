import type { CharacterCard } from "@tcg/lorcana-types";
import { christopherRobinHunnySageIconicI18n } from "./246-christopher-robin-hunny-sage-iconic.i18n";

export const christopherRobinHunnySageIconic: CharacterCard = {
  id: "oJt",
  canonicalId: "ci_JX3",
  slug: "lorcana-ci_JX3",
  printings: [
    {
      id: "set13-246-iconic",
      artId: "ci_JX3-iconic",
      setCode: "set13",
      collectorNumber: "246",
      rarity: "iconic",
      imageUrl: "",
    },
  ],
  reprints: ["set13-061"],
  cardType: "character",
  name: "Christopher Robin",
  version: "Hunny Sage",
  inkType: ["amethyst", "sapphire"],
  franchise: "Winnie the Pooh",
  set: "013",
  cardNumber: 246,
  rarity: "legendary",
  specialRarity: "iconic",
  cost: 6,
  strength: 4,
  willpower: 4,
  lore: 2,
  inkable: true,
  externalIds: {
    lorcast: "crd_61b7042adadb4518b842173c39ffe07b",
    tcgPlayer: "702652",
  },
  text: [
    {
      title: "GATHER THE PARTY",
      description: "You can have other Hunny characters in your deck regardless of ink type.",
    },
    {
      title: "MAGICAL SUMMONS",
      description:
        "When you play this character, you may search your deck for a Hunny card, reveal it, and put it in your hand. If you do, shuffle your deck.",
    },
  ],
  classifications: ["Dreamborn", "Hero", "Hunny"],
  deckConstructionRules: [
    {
      type: "ignore-ink-types",
      filter: { cardType: "character", classification: "Hunny" },
      excludeSourceCard: true,
    },
  ],
  abilities: [
    {
      type: "triggered",
      name: "MAGICAL SUMMONS",
      text: "MAGICAL SUMMONS When you play this character, you may search your deck for a Hunny card, reveal it, and put it in your hand. If you do, shuffle your deck.",
      trigger: {
        event: "play",
        on: "SELF",
        timing: "when",
      },
      effect: {
        type: "optional",
        chooser: "CONTROLLER",
        effect: {
          type: "search-deck",
          classification: "Hunny",
          putInto: "hand",
          reveal: true,
          shuffle: true,
        },
      },
    },
  ],
  i18n: christopherRobinHunnySageIconicI18n,
};
