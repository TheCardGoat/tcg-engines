import type { CharacterCard } from "@tcg/lorcana-types";
import { baymaxAmpedUpEnchantedI18n } from "./237-baymax-amped-up-enchanted.i18n";

export const baymaxAmpedUpEnchanted: CharacterCard = {
  id: "m0T",
  canonicalId: "ci_07k",
  slug: "lorcana-ci_07k",
  printings: [
    {
      id: "set14-237-enchanted",
      artId: "ci_07k-enchanted",
      setCode: "set14",
      collectorNumber: "237",
      rarity: "enchanted",
      imageUrl: "",
    },
  ],
  reprints: ["set14-158"],
  cardType: "character",
  name: "Baymax",
  version: "Amped Up",
  inkType: ["sapphire"],
  franchise: "Big Hero 6",
  set: "014",
  cardNumber: 237,
  rarity: "enchanted",
  specialRarity: "enchanted",
  cost: 7,
  strength: 5,
  willpower: 8,
  lore: 2,
  inkable: true,
  externalIds: {
    lorcast: "crd_fd8709ece8b04d599379c9d168510c43",
    tcgPlayer: "722508",
  },
  text: [
    {
      title:
        "Shift Remove 2 ink drops (You may remove 2 ink drops to play this on top of one of your characters named Baymax.)",
    },
    {
      title: "SUPERCHARGE",
      description:
        "If you would get an ink drop, you may put the top card of your deck into your inkwell facedown and exerted instead.",
    },
  ],
  classifications: ["Dreamborn", "Super", "Hero", "Robot"],
  abilities: [
    {
      id: "BAY-1",
      name: "Shift Remove 2 ink drops",
      type: "keyword",
      keyword: "Shift",
      text: "Shift Remove 2 ink drops (You may remove 2 ink drops to play this on top of one of your characters named Baymax.)",
      shiftTarget: "Baymax",
      cost: { inkDrops: 2 },
    },
    {
      id: "baymax-1",
      name: "Supercharge",
      type: "static",
      text: "Supercharge If you would get an ink drop, you may put the top card of your deck into your inkwell facedown and exerted instead.",
      effect: {
        type: "restriction",
        restriction: "would-gain-ink-drop-replacement",
        target: "SELF",
      },
    },
  ],
  i18n: baymaxAmpedUpEnchantedI18n,
};
