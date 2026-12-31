import type { CharacterCard } from "@tcg/lorcana-types";
import { belleExceptionalWriterEnchantedI18n } from "./230-belle-exceptional-writer-enchanted.i18n";

import { shift } from "../../../helpers/abilities/shift";

export const belleExceptionalWriterEnchanted: CharacterCard = {
  id: "GmM",
  canonicalId: "ci_jz8",
  slug: "lorcana-ci_jz8",
  printings: [
    {
      id: "set14-230-enchanted",
      artId: "ci_jz8-enchanted",
      setCode: "set14",
      collectorNumber: "230",
      rarity: "enchanted",
      imageUrl: "",
    },
  ],
  reprints: ["set14-090"],
  cardType: "character",
  name: "Belle",
  version: "Exceptional Writer",
  inkType: ["emerald"],
  franchise: "Beauty and the Beast",
  set: "014",
  cardNumber: 230,
  rarity: "enchanted",
  specialRarity: "enchanted",
  cost: 5,
  strength: 4,
  willpower: 5,
  lore: 2,
  inkable: true,
  externalIds: {
    lorcast: "crd_d61e937489bc4d479704f570a72b6f90",
    tcgPlayer: "722440",
  },
  text: [
    {
      title: "Shift 3 {I}",
    },
    {
      title: "HYPERIA CITY TIPS",
      description:
        "During your turn, whenever this character exerts, you pay 2 {I} less for the next action you play this turn.",
    },
    {
      title: "HYPERIA CITY SECRETS",
      description: "During your turn, whenever you play a third action, gain 3 lore.",
    },
  ],
  classifications: ["Dreamborn", "Hero", "Princess"],
  abilities: [
    shift(3),
    {
      id: "jz8-1",
      name: "Hyperia City Tips",
      type: "triggered",
      text: "Hyperia City Tips During your turn, whenever this character exerts, you pay 2 {I} less for the next action you play this turn.",
      trigger: {
        event: "exert",
        on: "SELF",
        timing: "whenever",
        restrictions: [{ type: "during-turn", whose: "your" }],
      },
      effect: {
        type: "cost-reduction",
        amount: 2,
        cardType: "action",
        duration: "next-play-this-turn",
        target: "CONTROLLER",
      },
    },
    {
      id: "jz8-2",
      name: "Hyperia City Secrets",
      type: "triggered",
      text: "Hyperia City Secrets During your turn, whenever you play a third action, gain 3 lore.",
      trigger: {
        event: "play",
        on: {
          cardType: "action",
          controller: "you",
        },
        timing: "whenever",
        restrictions: [{ type: "during-turn", whose: "your" }],
      },
      condition: {
        type: "turn-metric",
        metric: "played-actions",
        comparison: {
          operator: "eq",
          value: 3,
        },
      },
      effect: {
        type: "gain-lore",
        amount: 3,
        target: "CONTROLLER",
      },
    },
  ],
  i18n: belleExceptionalWriterEnchantedI18n,
};
