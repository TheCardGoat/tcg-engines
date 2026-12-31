//
// Valen Solariel, Light of the Hunt (ac-ac7-084) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/valen-solariel-light-of-the-hunt.generated.ts";

export const ValenSolarielLightOfTheHunt = defineCard(acPrintedCard, {
  selfCostReduction: {
    pips: { white: 2 },
    condition: { type: "healthGainedThisTurn", comparison: { operator: "gte", value: 2 } },
  },
  abilities: [
    {
      kind: "triggered",
      text: "At the end of your turn if you have less health than any opponent, ready this.",
      trigger: { event: "endOfTurn" },
      condition: { type: "healthBelowOpponent" },
      effects: [{ type: "ready", target: { type: "self" } }],
    },
  ],
});
