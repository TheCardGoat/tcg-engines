import type { CharacterCard } from "@tcg/lorcana-types";
import { minnieMouseAmethystChampionC2ChallengeI18n } from "./c2-019-minnie-mouse-amethyst-champion-challenge.i18n";

export const minnieMouseAmethystChampionC2Challenge: CharacterCard = {
  id: "Tgq",
  canonicalId: "ci_8af",
  slug: "lorcana-ci_8af",
  printings: [
    {
      id: "set10-c2-019-challenge",
      artId: "ci_8af-challenge",
      setCode: "set10",
      collectorNumber: "19",
      rarity: "challenge",
      imageUrl: "",
    },
  ],
  reprints: ["set10-035"],
  cardType: "character",
  name: "Minnie Mouse",
  version: "Amethyst Champion",
  inkType: ["amethyst"],
  set: "010",
  cardNumber: 19,
  rarity: "special",
  specialRarity: "challenge",
  cost: 4,
  strength: 2,
  willpower: 3,
  lore: 2,
  inkable: true,
  externalIds: {
    lorcast: "crd_7667c79b34784802930a659a5c904ccf",
    tcgPlayer: "659760",
  },
  text: [
    {
      title: "MYSTICAL BALANCE",
      description:
        "Whenever one of your other Amethyst characters is banished in a challenge, you may draw a card.",
    },
  ],
  classifications: ["Dreamborn", "Hero"],
  abilities: [
    {
      id: "1kv-1",
      effect: {
        chooser: "CONTROLLER",
        effect: {
          amount: 1,
          target: "CONTROLLER",
          type: "draw",
        },
        type: "optional",
      },
      name: "MYSTICAL BALANCE",
      trigger: {
        event: "banish",
        timing: "whenever",
        on: "YOUR_OTHER_AMETHYST_CHARACTERS",
        restrictions: [
          {
            type: "in-challenge",
          },
        ],
      },
      type: "triggered",
      text: "MYSTICAL BALANCE Whenever one of your other Amethyst characters is banished in a challenge, you may draw a card.",
    },
  ],
  i18n: minnieMouseAmethystChampionC2ChallengeI18n,
};
