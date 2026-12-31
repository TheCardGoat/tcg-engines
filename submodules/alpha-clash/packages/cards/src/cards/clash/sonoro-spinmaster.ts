//
// Sonoro, Spinmaster (ac-ac3-043) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/sonoro-spinmaster.generated.ts";

export const SonoroSpinmaster = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      text: "If this card enters from Oblivion, you may ready target friendly Clash card.",
      trigger: { event: "enterPlay", fromZone: "oblivion" },
      optional: true,
      effects: [
        {
          type: "chooseTarget",
          target: { type: "card", controller: "friendly", cardTypes: ["clash"], zones: ["clash"] },
          effects: [
            {
              type: "ready",
              target: {
                type: "card",
                controller: "friendly",
                cardTypes: ["clash"],
                zones: ["clash"],
                chosen: true,
              },
            },
          ],
        },
      ],
    },
  ],
});
