import type { CharacterCard } from "@tcg/lorcana-types";
import { daisyDuckSavvyInvestorEpicI18n } from "./217-daisy-duck-savvy-investor-epic.i18n";

export const daisyDuckSavvyInvestorEpic: CharacterCard = {
  id: "k9K",
  canonicalId: "ci_kE4",
  slug: "lorcana-ci_kE4",
  printings: [
    {
      id: "set14-217-epic",
      artId: "ci_kE4-epic",
      setCode: "set14",
      collectorNumber: "217",
      rarity: "epic",
      imageUrl: "",
    },
  ],
  reprints: ["set14-149"],
  cardType: "character",
  name: "Daisy Duck",
  version: "Savvy Investor",
  inkType: ["sapphire"],
  set: "014",
  cardNumber: 217,
  rarity: "epic",
  specialRarity: "epic",
  cost: 3,
  strength: 3,
  willpower: 3,
  lore: 1,
  inkable: false,
  externalIds: {
    lorcast: "crd_c3c29c47bd444c8ca344d7acedec3a15",
    tcgPlayer: "722499",
  },
  text: [
    {
      title: "SAVE FOR THE FUTURE",
      description:
        "When you play this character, you may put a card from your hand into your inkwell facedown and exerted.",
    },
  ],
  classifications: ["Dreamborn", "Hero"],
  abilities: [
    {
      id: "daisy-1",
      name: "Save for the Future",
      type: "triggered",
      text: "Save for the Future When you play this character, you may put a card from your hand into your inkwell facedown and exerted.",
      trigger: {
        event: "play",
        on: "SELF",
        timing: "when",
      },
      effect: {
        type: "optional",
        chooser: "CONTROLLER",
        effect: {
          type: "put-into-inkwell",
          source: "hand",
          target: "CONTROLLER",
          exerted: true,
          facedown: true,
          chosenBy: "you",
        },
      },
    },
  ],
  i18n: daisyDuckSavvyInvestorEpicI18n,
};
