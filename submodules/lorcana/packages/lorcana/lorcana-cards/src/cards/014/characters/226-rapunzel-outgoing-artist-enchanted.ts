import type { CharacterCard } from "@tcg/lorcana-types";
import { rapunzelOutgoingArtistEnchantedI18n } from "./226-rapunzel-outgoing-artist-enchanted.i18n";

export const rapunzelOutgoingArtistEnchanted: CharacterCard = {
  id: "d56",
  canonicalId: "ci_SHv",
  slug: "lorcana-ci_SHv",
  printings: [
    {
      id: "set14-226-enchanted",
      artId: "ci_SHv-enchanted",
      setCode: "set14",
      collectorNumber: "226",
      rarity: "enchanted",
      imageUrl: "",
    },
  ],
  reprints: ["set14-055"],
  cardType: "character",
  name: "Rapunzel",
  version: "Outgoing Artist",
  inkType: ["amethyst"],
  franchise: "Tangled",
  set: "014",
  cardNumber: 226,
  rarity: "enchanted",
  specialRarity: "enchanted",
  cost: 1,
  strength: 0,
  willpower: 1,
  lore: 1,
  inkable: true,
  externalIds: {
    lorcast: "crd_e111f3608b5e470d862124795daa01ba",
    tcgPlayer: "722405",
  },
  text: [
    {
      title: "PICTURE PERFECT",
      description:
        "Whenever this character quests, you may choose another character and reveal a character card in your hand. If they have the same name, draw a card.",
    },
  ],
  classifications: ["Dreamborn", "Hero", "Princess"],
  abilities: [
    {
      id: "rapunzel-1",
      name: "Picture Perfect",
      type: "triggered",
      text: "Picture Perfect Whenever this character quests, you may choose another character and reveal a character card in your hand. If they have the same name, draw a card.",
      trigger: {
        event: "quest",
        on: "SELF",
        timing: "whenever",
      },
      effect: {
        type: "optional",
        chooser: "CONTROLLER",
        effect: {
          type: "sequence",
          steps: [
            {
              type: "select-target",
              target: {
                selector: "chosen",
                count: 1,
                owner: "any",
                zones: ["play"],
                cardTypes: ["character"],
                excludeSelf: true,
              },
            },
            {
              type: "select-target",
              target: {
                selector: "chosen",
                count: 1,
                owner: "you",
                zones: ["hand"],
                cardTypes: ["character"],
              },
            },
            { type: "reveal", target: "previous-target", amount: 1 },
            {
              type: "conditional",
              condition: { type: "revealed-matches-chosen-name" },
              then: { type: "draw", amount: 1, target: "CONTROLLER" },
            },
          ],
        },
      },
    },
  ],
  i18n: rapunzelOutgoingArtistEnchantedI18n,
};
