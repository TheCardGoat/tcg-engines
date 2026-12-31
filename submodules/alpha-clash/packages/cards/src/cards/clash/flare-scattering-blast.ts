//
// Flare, Scattering Blast (ac-ac2-104) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/flare-scattering-blast.generated.ts";

export const FlareScatteringBlast = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      text: "Trigger - Defeat: Deal X damage to target Clash card, where X is equal to the number of Clash cards you control.",
      trigger: {
        event: "defeated",
      },
      effects: [
        {
          type: "chooseTarget",
          target: { type: "card", cardTypes: ["clash"], zones: ["clash"] },
          effects: [
            {
              type: "dealDamage",
              target: { type: "card", cardTypes: ["clash"], zones: ["clash"], chosen: true },
              amount: {
                type: "count",
                target: {
                  type: "card",
                  controller: "friendly",
                  cardTypes: ["clash"],
                  zones: ["clash"],
                },
              },
              damageType: "non-clash",
            },
          ],
        },
      ],
    },
  ],
});
