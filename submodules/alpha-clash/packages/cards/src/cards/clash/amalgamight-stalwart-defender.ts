import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/amalgamight-stalwart-defender.generated.ts";

export const AmalgamightStalwartDefender = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "static",
      text: "Other Synthoria Clash cards may pay one resource to ready during Counter - Attack.",
      grantAbility: {
        target: {
          type: "card",
          zones: ["clash"],
          cardTypes: ["clash"],
          planets: ["Synthoria"],
          excludeSelf: true,
        },
        ability: {
          kind: "activated",
          text: "Counter - Attack. Pay one to ready this card.",
          counter: "attack",
          cost: { kind: "resources", cost: { total: 1 } },
          effects: [{ type: "ready", target: { type: "source" } }],
        },
      },
    },
  ],
});
