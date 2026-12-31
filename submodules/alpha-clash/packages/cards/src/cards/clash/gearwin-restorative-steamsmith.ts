//
// Gearwin, Restorative Steamsmith (ac-ac6-148) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/gearwin-restorative-steamsmith.generated.ts";

export const GearwinRestorativeSteamsmith = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      text: "When you resolve a Discover effect for the first time each turn, target Contender gains one health.",
      trigger: { event: "discoverResolved", firstThisTurn: true },
      observer: { controller: "friendly" },
      oncePerTurn: true,
      effects: [
        {
          type: "gainHealth",
          controller: "any",
          amount: 1,
          target: { type: "contender", controller: "any", chosen: true },
        },
      ],
    },
  ],
});
