import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/contenders/genesis-emissary-of-chaos.generated.ts";

export const GenesisEmissaryOfChaos = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "static",
      text: "Play one ready resource each turn, then replace it from hand.",
      healthThreshold: 30,
      playReadyResource: true,
    },
    {
      kind: "triggered",
      text: "You may activate the Portal when you play a Genesis Clash from resources.",
      trigger: { event: "cardPlayed" },
      observer: { controller: "friendly", cardTypes: ["clash"], characterName: "Genesis" },
      healthThreshold: 30,
      condition: { type: "playedFrom", zone: "resource" },
      optional: true,
      effects: [{ type: "activatePortal" }],
    },
    {
      kind: "static",
      text: "Non-Clash Buff cards from resources cost two blue less.",
      healthThreshold: 15,
      playCostReduction: {
        target: {
          type: "card",
          zones: ["resource"],
          controller: "friendly",
          excludeSubtypes: ["clash-buff"],
        },
        color: "blue",
        amount: 2,
      },
    },
  ],
});
