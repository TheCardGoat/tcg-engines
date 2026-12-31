import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/war-s-gauntlets.generated.ts";

export const WarSGauntlets = defineCard(acPrintedCard, {
  attachRestriction: {
    text: "Attach only to a War Contender.",
    host: { type: "card", cardTypes: ["contender"], characterName: "War" },
  },
  conditionalAttachCost: {
    reduction: {
      target: {
        type: "card",
        controller: "friendly",
        zones: ["clash"],
        tokenOnly: true,
        exactNames: ["War Minion"],
      },
      color: "red",
    },
  },
  abilities: [
    {
      kind: "static",
      text: "Attached card can attach an additional Javelin Contender Weapon.",
      condition: { type: "selfAttached" },
      additionalNamedWeaponAttachments: { names: ["Javelin"], amount: 1 },
    },
    {
      kind: "static",
      text: "If attached and the Portal is open, the first War Minion creation each turn creates an additional one.",
      condition: {
        type: "allOf",
        conditions: [{ type: "selfAttached" }, { type: "portal", open: true }],
      },
      tokenCreationBonus: {
        name: "War Minion",
        cardType: "clash",
        amount: 1,
        firstCreationEachTurn: true,
      },
    },
  ],
});
