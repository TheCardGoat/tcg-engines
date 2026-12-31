import type { CharacterCard } from "@tcg/lorcana-types";
import { nickWildeProvidingBackupRPHChallengeI18n } from "./rph-005-nick-wilde-providing-backup-challenge.i18n";

export const nickWildeProvidingBackupRPHChallenge: CharacterCard = {
  id: "3l2",
  canonicalId: "ci_6lX",
  slug: "lorcana-ci_6lX",
  printings: [
    {
      id: "set14-rph-005-challenge",
      artId: "ci_6lX-challenge",
      setCode: "set14",
      collectorNumber: "5",
      rarity: "challenge",
      imageUrl: "",
    },
  ],
  reprints: ["set14-025"],
  cardType: "character",
  name: "Nick Wilde",
  version: "Providing Backup",
  inkType: ["amber"],
  franchise: "Zootropolis",
  set: "014",
  cardNumber: 5,
  rarity: "special",
  specialRarity: "challenge",
  cost: 2,
  strength: 3,
  willpower: 2,
  lore: 1,
  inkable: true,
  externalIds: {
    lorcast: "crd_0777949fd088446fb7fea975ea0657cd",
    tcgPlayer: "722375",
  },
  text: [
    {
      title: "I'VE GOT THIS",
      description:
        "While you have another Detective character in play, this character gains Support. (Whenever they quest, you may add their {S} to another chosen character's {S} this turn.)",
    },
  ],
  classifications: ["Storyborn", "Ally", "Detective"],
  abilities: [
    {
      id: "6lX-1",
      name: "I'VE GOT THIS",
      type: "static",
      text: "I'VE GOT THIS While you have another Detective character in play, this character gains Support. (Whenever they quest, you may add their {S} to another chosen character's {S} this turn.)",
      condition: {
        type: "target-query",
        query: {
          selector: "all",
          owner: "you",
          zones: ["play"],
          cardType: "character",
          excludeSelf: true,
          filters: [{ type: "has-classification", classification: "Detective" }],
        },
        comparison: { operator: "gte", value: 1 },
      },
      effect: {
        type: "gain-keyword",
        keyword: "Support",
        target: "SELF",
      },
    },
  ],
  i18n: nickWildeProvidingBackupRPHChallengeI18n,
};
