//
// Shadowlight, Finding Equilibrium (ac-ac3-069) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/shadowlight-finding-equilibrium.generated.ts";

export const ShadowlightFindingEquilibrium = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      text: "Target Clash card gets -X/-0 until end of turn, where X is equal to the amount of [Shadowlight] Clash cards you control.",
      trigger: { event: "enterPlay" },
      effects: [
        {
          type: "modifyStats",
          target: { type: "card", controller: "any", cardTypes: ["clash"], chosen: true },
          attack: {
            type: "count",
            times: -1,
            target: {
              type: "card",
              controller: "friendly",
              cardTypes: ["clash"],
              nameIncludes: "Shadowlight",
              zones: ["clash"],
            },
          },
          defense: 0,
          duration: "endOfTurn",
        },
      ],
    },
  ],
});
