//
// Clockwork Codex (ac-ac7-161) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/clockwork-codex.generated.ts";

export const ClockworkCodex = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      text: "When you resolve a non-Ambush Trap, Engage: Target Contender gains one health.",
      trigger: { event: "trapResolved" },
      observer: { controller: "friendly", cardTypes: ["accessory"], subtypes: ["trap"] },
      cost: { kind: "engage", target: { type: "self" } },
      effects: [
        {
          type: "chooseTarget",
          target: { type: "contender", controller: "any" },
          prompt: "Choose a Contender to gain one health",
          effects: [
            {
              type: "gainHealth",
              controller: "friendly",
              target: { type: "contender", controller: "any", chosen: true },
              amount: 1,
            },
          ],
        },
      ],
    },
    {
      kind: "triggered",
      text: "Draw a card.",
      trigger: { event: "enterPlay" },
      effects: [{ type: "draw", controller: "friendly", amount: 1 }],
    },
    {
      kind: "triggered",
      text: "Discover: You may pay R. If you do, put this into play.",
      trigger: { event: "diminished" },
      optional: true,
      cost: { kind: "resources", cost: { total: 1, pips: { red: 1 } } },
      effects: [
        {
          type: "tutor",
          controller: "friendly",
          target: { type: "eventCard" },
          destination: "accessoryZone",
        },
      ],
    },
  ],
});
