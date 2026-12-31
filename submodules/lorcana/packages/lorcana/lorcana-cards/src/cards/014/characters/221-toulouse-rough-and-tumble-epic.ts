import type { CharacterCard } from "@tcg/lorcana-types";
import { toulouseRoughAndTumbleEpicI18n } from "./221-toulouse-rough-and-tumble-epic.i18n";

export const toulouseRoughAndTumbleEpic: CharacterCard = {
  id: "RXH",
  canonicalId: "ci_yL5",
  slug: "lorcana-ci_yL5",
  printings: [
    {
      id: "set14-221-epic",
      artId: "ci_yL5-epic",
      setCode: "set14",
      collectorNumber: "221",
      rarity: "epic",
      imageUrl: "",
    },
  ],
  reprints: ["set14-182"],
  cardType: "character",
  name: "Toulouse",
  version: "Rough and Tumble",
  inkType: ["steel"],
  franchise: "Aristocats",
  set: "014",
  cardNumber: 221,
  rarity: "epic",
  specialRarity: "epic",
  cost: 2,
  strength: 1,
  willpower: 2,
  lore: 1,
  inkable: true,
  externalIds: {
    lorcast: "crd_7bbd2b04887c4ec997d2b7cf1a5eb72b",
    tcgPlayer: "722532",
  },
  text: [
    {
      title: "UNBECOMING BEHAVIOR",
      description:
        "When you play this character, opponents can't play actions until the start of your next turn.",
    },
  ],
  classifications: ["Storyborn", "Ally"],
  abilities: [
    {
      id: "yL5-1",
      name: "UNBECOMING BEHAVIOR",
      type: "triggered",
      text: "UNBECOMING BEHAVIOR When you play this character, opponents can't play actions until the start of your next turn.",
      trigger: {
        event: "play",
        on: "SELF",
        timing: "when",
      },
      effect: {
        type: "restriction",
        restriction: "cant-play-actions",
        target: "OPPONENTS",
        duration: "until-start-of-next-turn",
      },
    },
  ],
  i18n: toulouseRoughAndTumbleEpicI18n,
};
