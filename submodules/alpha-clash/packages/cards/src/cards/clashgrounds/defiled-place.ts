//
// Defiled Place (ac-ac3-031) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clashgrounds/defiled-place.generated.ts";

export const DefiledPlace = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      text: "Trigger - Enter: Choose target Clash card. Resolve any of that Clash card's Trigger - Enter effects, as if it just entered play under your control.",
      trigger: { event: "enterPlay" },
      effects: [
        {
          type: "chooseTarget",
          target: { type: "card", cardTypes: ["clash"], zones: ["clash"] },
          effects: [
            {
              type: "replayEnter",
              target: { type: "card", cardTypes: ["clash"], zones: ["clash"], chosen: true },
            },
          ],
        },
      ],
    },
    {
      kind: "static",
      text: "Clash cards get -1/-0.",
      statMod: {
        target: { type: "card", cardTypes: ["clash"] },
        attack: -1,
        defense: 0,
      },
    },
  ],
});
