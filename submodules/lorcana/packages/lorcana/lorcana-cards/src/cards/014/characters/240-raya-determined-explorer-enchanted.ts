import type { CharacterCard } from "@tcg/lorcana-types";
import { rayaDeterminedExplorerEnchantedI18n } from "./240-raya-determined-explorer-enchanted.i18n";

export const rayaDeterminedExplorerEnchanted: CharacterCard = {
  id: "Dmd",
  canonicalId: "ci_VHh",
  slug: "lorcana-ci_VHh",
  printings: [
    {
      id: "set14-240-enchanted",
      artId: "ci_VHh-enchanted",
      setCode: "set14",
      collectorNumber: "240",
      rarity: "enchanted",
      imageUrl: "",
    },
  ],
  reprints: ["set14-177"],
  cardType: "character",
  name: "Raya",
  version: "Determined Explorer",
  inkType: ["steel"],
  franchise: "Raya and the Last Dragon",
  set: "014",
  cardNumber: 240,
  rarity: "enchanted",
  specialRarity: "enchanted",
  cost: 1,
  strength: 2,
  willpower: 1,
  lore: 1,
  inkable: true,
  externalIds: {
    lorcast: "crd_92e00c466ec541b2b3e15cf0c0604d93",
    tcgPlayer: "722527",
  },
  text: [
    {
      title: "TO THE ENDS OF THE REALM",
      description: "This character gets +1 {L} for each location you have in play.",
    },
  ],
  classifications: ["Storyborn", "Hero", "Princess"],
  abilities: [
    {
      id: "VHh-1",
      name: "To the Ends of the Realm",
      type: "static",
      text: "To the Ends of the Realm This character gets +1 {L} for each location you have in play.",
      effect: {
        type: "modify-stat",
        stat: "lore",
        modifier: {
          type: "for-each",
          counter: "locations",
        },
        target: "SELF",
      },
    },
  ],
  i18n: rayaDeterminedExplorerEnchantedI18n,
};
