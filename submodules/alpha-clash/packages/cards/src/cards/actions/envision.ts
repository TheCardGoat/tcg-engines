import type { AcEffect, AcTarget } from "@tcg/alpha-clash-types";
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/actions/envision.generated.ts";
const health = {
  type: "declared",
  index: 0,
  selector: { type: "contender", controller: "any" },
} as const;
const clash = {
  type: "declared",
  index: 0,
  selector: { type: "card", cardTypes: ["clash"], zones: ["clash"] },
} as const;
const foretell = (target: AcTarget, effects: readonly AcEffect[]): readonly AcEffect[] => [
  {
    type: "conditional",
    condition: { type: "targetIsLegal", target },
    then: [{ type: "foretell", amount: 2, controller: "friendly", then: effects }],
  },
];
export const Envision = defineCard(acPrintedCard, {
  playCondition: {
    text: "You may only play this card if your Contender is [Clarity].",
    condition: {
      type: "cardCount",
      target: {
        type: "card",
        cardTypes: ["contender"],
        zones: ["contender"],
        controller: "friendly",
        nameIncludes: "Clarity",
      },
      comparison: { operator: "gte", value: 1 },
    },
  },
  effects: [],
  modes: [
    {
      label: "Target Contender loses two health and your Contender gains two health",
      effects: foretell(health, [
        { type: "loseHealth", controller: "any", target: health, amount: 2 },
        { type: "gainHealth", controller: "friendly", amount: 2 },
      ]),
    },
    {
      label: "Target Clash card gets -2/-0 until end of turn",
      effects: foretell(clash, [
        { type: "modifyStats", target: clash, attack: -2, defense: 0, duration: "endOfTurn" },
      ]),
    },
  ],
});
