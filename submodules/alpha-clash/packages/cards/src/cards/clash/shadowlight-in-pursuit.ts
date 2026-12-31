//
// Shadowlight, In Pursuit (ac-ac2-061) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/shadowlight-in-pursuit.generated.ts";

export const ShadowlightInPursuit = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      text: "Target Contender or Clash card gets -1/-0 until end of turn for each [Shadowlight] Clash card you control.",
      trigger: {
        event: "attackDeclared",
      },
      condition: {
        type: "isAttacker",
      },
      effects: [
        {
          type: "modifyStats",
          target: {
            type: "card",
            controller: "any",
            cardTypes: ["clash", "contender"],
            chosen: true,
          },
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
