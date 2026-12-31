import type { CharacterCard } from "@tcg/lorcana-types";
import { tianaPartyHostessEnchantedI18n } from "./239-tiana-party-hostess-enchanted.i18n";

import { shift } from "../../../helpers/abilities";

export const tianaPartyHostessEnchanted: CharacterCard = {
  id: "816",
  canonicalId: "ci_j6f",
  slug: "lorcana-ci_j6f",
  printings: [
    {
      id: "set14-239-enchanted",
      artId: "ci_j6f-enchanted",
      setCode: "set14",
      collectorNumber: "239",
      rarity: "enchanted",
      imageUrl: "",
    },
  ],
  reprints: ["set14-196"],
  cardType: "character",
  name: "Tiana",
  version: "Party Hostess",
  inkType: ["steel"],
  franchise: "Princess and the Frog",
  set: "014",
  cardNumber: 239,
  rarity: "enchanted",
  specialRarity: "enchanted",
  cost: 7,
  strength: 4,
  willpower: 5,
  lore: 2,
  inkable: true,
  externalIds: {
    lorcast: "crd_181b597fbbc3457384a3b4d545807df3",
    tcgPlayer: "722546",
  },
  text: [
    {
      title: "Shift 5 {I}",
    },
    {
      title: "IDEAL VENUE",
      description:
        "When you play this character, you may draw 2 cards, then choose and discard a card. If you discarded a location card this way, you may play it from your discard for free.",
    },
  ],
  classifications: ["Dreamborn", "Hero", "Princess"],
  abilities: [
    shift(5),
    {
      id: "tiana-1",
      name: "IDEAL VENUE",
      type: "triggered",
      text: "IDEAL VENUE When you play this character, you may draw 2 cards, then choose and discard a card. If you discarded a location card this way, you may play it from your discard for free.",
      trigger: {
        event: "play",
        on: "SELF",
        timing: "when",
      },
      effect: {
        type: "optional",
        chooser: "CONTROLLER",
        effect: {
          type: "sequence",
          steps: [
            {
              type: "draw",
              amount: 2,
              target: "CONTROLLER",
            },
            {
              type: "discard",
              amount: 1,
              target: "CONTROLLER",
              from: "hand",
              chosen: true,
            },
            {
              type: "conditional",
              condition: {
                type: "discarded-card-is-card-type",
                cardType: "location",
              },
              then: {
                type: "optional",
                chooser: "CONTROLLER",
                effect: {
                  type: "play-card",
                  from: "discard",
                  cost: "free",
                  cardType: "location",
                  filter: { inEventSnapshotDiscardedCards: true },
                },
              },
            },
          ],
        },
      },
    },
  ],
  i18n: tianaPartyHostessEnchantedI18n,
};
