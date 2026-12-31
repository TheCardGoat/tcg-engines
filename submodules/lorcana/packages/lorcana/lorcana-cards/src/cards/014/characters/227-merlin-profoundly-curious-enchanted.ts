import type { CharacterCard } from "@tcg/lorcana-types";
import { merlinProfoundlyCuriousEnchantedI18n } from "./227-merlin-profoundly-curious-enchanted.i18n";

export const merlinProfoundlyCuriousEnchanted: CharacterCard = {
  id: "gQc",
  canonicalId: "ci_CTD",
  slug: "lorcana-ci_CTD",
  printings: [
    {
      id: "set14-227-enchanted",
      artId: "ci_CTD-enchanted",
      setCode: "set14",
      collectorNumber: "227",
      rarity: "enchanted",
      imageUrl: "",
    },
  ],
  reprints: ["set14-057"],
  cardType: "character",
  name: "Merlin",
  version: "Profoundly Curious",
  inkType: ["amethyst"],
  franchise: "Sword in the Stone",
  set: "014",
  cardNumber: 227,
  rarity: "enchanted",
  specialRarity: "enchanted",
  cost: 4,
  strength: 2,
  willpower: 3,
  lore: 2,
  inkable: false,
  externalIds: {
    lorcast: "crd_79da2a3a7584444e8d0b85d4ebf18a6f",
    tcgPlayer: "722407",
  },
  text: [
    {
      title: "UNTAPPED POTENTIAL",
      description:
        "When you play this character, get 1 ink drop. (You may remove an ink drop to pay 1 {I}.)",
    },
    {
      title: "THRILLING DISCOVERY",
      description: "Whenever this character quests, draw a card.",
    },
  ],
  classifications: ["Dreamborn", "Mentor", "Sorcerer"],
  abilities: [
    {
      id: "CTD-1",
      name: "Untapped Potential",
      type: "triggered",
      trigger: {
        event: "play",
        on: "SELF",
        timing: "when",
      },
      effect: {
        type: "gain-ink-drop",
        amount: 1,
        target: "CONTROLLER",
      },
      text: "Untapped Potential When you play this character, get 1 ink drop. (You may remove an ink drop to pay 1 {I}.)",
    },
    {
      id: "CTD-2",
      name: "Thrilling Discovery",
      type: "triggered",
      trigger: {
        event: "quest",
        on: "SELF",
        timing: "whenever",
      },
      effect: {
        type: "draw",
        amount: 1,
        target: "CONTROLLER",
      },
      text: "Thrilling Discovery Whenever this character quests, draw a card.",
    },
  ],
  i18n: merlinProfoundlyCuriousEnchantedI18n,
};
