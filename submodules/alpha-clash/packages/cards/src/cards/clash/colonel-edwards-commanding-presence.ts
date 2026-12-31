import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/colonel-edwards-commanding-presence.generated.ts";

export const ColonelEdwardsCommandingPresence = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "static",
      text: "Other Earth Clash cards get +0/+1.",
      statMod: {
        target: {
          type: "card",
          zones: ["clash"],
          cardTypes: ["clash"],
          planets: ["Earth"],
          excludeSelf: true,
        },
        defense: 1,
      },
    },
    {
      kind: "static",
      text: "Other friendly Alpha Hunter Clash cards get +1/+0.",
      statMod: {
        target: {
          type: "card",
          controller: "friendly",
          cardTypes: ["clash"],
          zones: ["clash"],
          affiliations: ["alpha-hunter"],
          excludeSelf: true,
        },
        attack: 1,
      },
    },
  ],
});
