import type { CharacterCard } from "@tcg/lorcana-types";
import { arielCollectorOfOdditiesEnchantedI18n } from "./236-ariel-collector-of-oddities-enchanted.i18n";

export const arielCollectorOfOdditiesEnchanted: CharacterCard = {
  id: "XxK",
  canonicalId: "ci_1wB",
  slug: "lorcana-ci_1wB",
  printings: [
    {
      id: "set14-236-enchanted",
      artId: "ci_1wB-enchanted",
      setCode: "set14",
      collectorNumber: "236",
      rarity: "enchanted",
      imageUrl: "",
    },
  ],
  reprints: ["set14-156"],
  cardType: "character",
  name: "Ariel",
  version: "Collector of Oddities",
  inkType: ["sapphire"],
  franchise: "Little Mermaid",
  set: "014",
  cardNumber: 236,
  rarity: "enchanted",
  specialRarity: "enchanted",
  cost: 5,
  strength: 3,
  willpower: 5,
  lore: 1,
  inkable: true,
  externalIds: {
    lorcast: "crd_5f0de7933f2d434097be4c11bbd80828",
    tcgPlayer: "722506",
  },
  text: [
    {
      title: "ONE OF A KIND",
      description:
        "Whenever you play an item, if the item you played has a different name than each other item you have in play, draw a card.",
    },
    {
      title: "PERSONAL COLLECTION",
      description:
        "For each item with a different name you have in play, this character gets +1 {L}.",
    },
  ],
  classifications: ["Dreamborn", "Hero", "Princess"],
  abilities: [
    {
      id: "ariel-1",
      name: "One of a Kind",
      type: "triggered",
      text: "One of a Kind Whenever you play an item, if the item you played has a different name than each other item you have in play, draw a card.",
      trigger: {
        event: "play",
        on: {
          cardType: "item",
          controller: "you",
        },
        timing: "whenever",
      },
      condition: {
        type: "played-card-name",
        zone: "play",
        cardTypes: ["item"],
        excludeSelf: true,
        requireAbsent: true,
      },
      effect: {
        type: "draw",
        amount: 1,
        target: "CONTROLLER",
      },
    },
    {
      id: "ariel-2",
      name: "Personal Collection",
      type: "static",
      text: "Personal Collection For each item with a different name you have in play, this character gets +1 {L}.",
      effect: {
        type: "modify-stat",
        stat: "lore",
        modifier: {
          type: "count",
          what: "distinct-item-names-in-play",
          controller: "you",
        },
        target: "SELF",
      },
    },
  ],
  i18n: arielCollectorOfOdditiesEnchantedI18n,
};
