//
// Celestial Restoration (ac-ac7-094) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/celestial-restoration.generated.ts";

export const CelestialRestoration = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      text: "When your Contender gains health from an Action, Engage: Ready a resource you control.",
      trigger: { event: "contenderGainedHealth", fromCardType: "action" },
      observer: { controller: "friendly", cardTypes: ["contender"] },
      optional: true,
      cost: { kind: "engage", target: { type: "source" } },
      effects: [
        {
          type: "chooseTarget",
          target: { type: "card", controller: "friendly", zones: ["resource"] },
          effects: [
            {
              type: "ready",
              target: { type: "card", controller: "friendly", zones: ["resource"], chosen: true },
            },
          ],
        },
      ],
    },
  ],
});
