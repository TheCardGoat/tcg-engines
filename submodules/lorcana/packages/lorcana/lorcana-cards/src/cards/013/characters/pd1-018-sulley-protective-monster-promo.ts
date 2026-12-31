import type { CharacterCard } from "@tcg/lorcana-types";
import { sulleyProtectiveMonsterPD1PromoI18n } from "./pd1-018-sulley-protective-monster-promo.i18n";

export const sulleyProtectiveMonsterPD1Promo: CharacterCard = {
  id: "ozN",
  canonicalId: "ci_hUj",
  slug: "lorcana-ci_hUj",
  printings: [
    {
      id: "set13-pd1-018-promo",
      artId: "ci_hUj-promo",
      setCode: "set13",
      collectorNumber: "18",
      rarity: "promo",
      imageUrl: "",
    },
  ],
  reprints: ["set13-128"],
  cardType: "character",
  name: "Sulley",
  version: "Protective Monster",
  inkType: ["ruby"],
  franchise: "Monsters, Inc.",
  set: "013",
  cardNumber: 18,
  rarity: "special",
  specialRarity: "promo",
  cost: 3,
  strength: 2,
  willpower: 5,
  lore: 1,
  inkable: true,
  externalIds: {
    lorcast: "crd_fdbb9d60b67c409682154ec3b20bd530",
    tcgPlayer: "702691",
  },
  text: [
    {
      title: "FEARSOME GLARE",
      description: "When you play this character, you may exert all cards in your inkwell.",
    },
    {
      title: "RILED UP",
      description:
        "While all cards in your inkwell are exerted, this character gains Rush. (They can challenge the turn they're played.)",
    },
  ],
  classifications: ["Storyborn", "Hero", "Monster"],
  abilities: [
    {
      id: "hUj-1",
      name: "FEARSOME GLARE",
      type: "triggered",
      text: "FEARSOME GLARE When you play this character, you may exert all cards in your inkwell.",
      trigger: {
        event: "play",
        on: "SELF",
        timing: "when",
      },
      effect: {
        type: "optional",
        chooser: "CONTROLLER",
        effect: {
          type: "exert",
          target: {
            selector: "all",
            count: "all",
            owner: "you",
            zones: ["inkwell"],
          },
        },
      },
    },
    {
      id: "hUj-2",
      name: "RILED UP",
      type: "static",
      text: "RILED UP While all cards in your inkwell are exerted, this character gains Rush.",
      condition: {
        type: "resource-count",
        what: "ready-cards-in-inkwell",
        controller: "you",
        comparison: "equal",
        value: 0,
      },
      effect: {
        type: "gain-keyword",
        keyword: "Rush",
        target: "SELF",
      },
    },
  ],
  i18n: sulleyProtectiveMonsterPD1PromoI18n,
};
