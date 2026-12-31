//
// Valen Solariel, Radiant Surge (ac-ac6-089) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/valen-solariel-radiant-surge.generated.ts";

export const ValenSolarielRadiantSurge = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      text: "Whenever you play a Clash Buff for the first time each turn, you may ready this card.",
      trigger: { event: "cardPlayed" },
      observer: { controller: "friendly", cardTypes: ["action"], subtypes: ["clash-buff"] },
      oncePerTurn: true,
      effects: [{ type: "ready", target: { type: "self" } }],
    },
  ],
});
