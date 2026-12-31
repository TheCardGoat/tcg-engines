//
// Sonoro, Sonic Blaster (ac-ac2-036) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/sonoro-sonic-blaster.generated.ts";

export const SonoroSonicBlaster = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      text: "You may engage target Clash card you control. If you do, put a Clash card with an initial resource cost of two or less from your Oblivion into play.",
      trigger: {
        event: "victory",
      },
      optional: true,
      effects: [
        {
          type: "engage",
          target: {
            type: "card",
            controller: "friendly",
            cardTypes: ["clash"],
            chosen: true,
          },
        },
        {
          type: "tutor",
          controller: "friendly",
          target: {
            type: "card",
            controller: "friendly",
            cardTypes: ["clash"],
            costAtMost: 2,
            zones: ["oblivion"],
          },
          destination: "clash",
          amount: 1,
        },
      ],
    },
  ],
});
