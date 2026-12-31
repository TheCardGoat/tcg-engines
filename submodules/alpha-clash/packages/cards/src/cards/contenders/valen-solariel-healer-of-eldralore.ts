import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/contenders/valen-solariel-healer-of-eldralore.generated.ts";

export const ValenSolarielHealerOfEldralore = defineCard(acPrintedCard, {
  symbols: ["savior"],
  abilities: [
    {
      kind: "triggered",
      text: "The first Action you play on your turn grants Recover 1 to a friendly Rogue Clash.",
      healthThreshold: 20,
      trigger: { event: "cardPlayed", cardType: "action", firstActionThisTurn: true },
      observer: { controller: "friendly" },
      condition: { type: "activeTurn", owner: "friendly" },
      effects: [
        {
          type: "gainKeyword",
          target: {
            type: "card",
            controller: "friendly",
            cardTypes: ["clash"],
            zones: ["clash"],
            affiliations: ["rogue"],
            chosen: true,
          },
          keyword: "recover",
          value: 1,
          duration: "endOfTurn",
        },
      ],
    },
    {
      kind: "triggered",
      text: "The first time your Contender would gain health on your turn, you may draw.",
      healthThreshold: 20,
      trigger: { event: "contenderWouldGainHealth" },
      condition: { type: "activeTurn", owner: "friendly" },
      oncePerTurn: true,
      optional: true,
      effects: [{ type: "draw", controller: "friendly", amount: 1 }],
    },
    {
      kind: "triggered",
      text: "When you play a Quick Action, engage to grant Daunting.",
      healthThreshold: 12,
      trigger: { event: "cardPlayed", cardType: "action", subtype: "quick" },
      observer: { controller: "friendly" },
      cost: { kind: "engage", target: { type: "self" } },
      effects: [
        {
          type: "gainKeyword",
          target: { type: "card", cardTypes: ["clash"], zones: ["clash"], chosen: true },
          keyword: "daunting",
          duration: "endOfTurn",
        },
      ],
    },
  ],
});
