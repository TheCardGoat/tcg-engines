//
// Windhoof, Arrowstorm (ac-ac7-088) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/windhoof-arrowstorm.generated.ts";

export const WindhoofArrowstorm = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "static",
      // [Destroyer] is the card's printed role symbol (rules 205.2/904.1d.1);
      // it carries no clash-time enforcement of its own.
      text: "[Destroyer]",
    },
    {
      kind: "triggered",
      text:
        "Trigger - Enter: Attach target white Weapon you control to this " +
        "without paying its attach cost. If it's Tempered, draw a card. " +
        "Otherwise, Temper it.",
      trigger: {
        event: "enterPlay",
      },
      effects: [
        {
          type: "attach",
          weapon: {
            type: "card",
            controller: "friendly",
            cardTypes: ["accessory"],
            subtypes: ["weapon"],
            colors: ["white"],
            zones: ["accessory"],
            chosen: true,
          },
        },
        {
          type: "conditional",
          condition: { type: "targetHasCounter", counter: "temper" },
          then: [{ type: "draw", controller: "friendly", amount: 1 }],
          otherwise: [
            {
              type: "optional",
              prompt: "Temper this Weapon?",
              effects: [
                {
                  type: "addCounters",
                  // The weapon now rides in the host's zone after the attach;
                  // no zone filter — the chosen binding is the weapon itself.
                  target: {
                    type: "card",
                    controller: "friendly",
                    cardTypes: ["accessory"],
                    subtypes: ["weapon"],
                    chosen: true,
                  },
                  counter: "temper",
                  amount: 1,
                },
              ],
            },
          ],
        },
      ],
    },
    {
      kind: "triggered",
      text: "Trigger - Victory: Ready your Contender. If you do, it gets +1/+1 until the end of the next clash this turn.",
      trigger: {
        event: "victory",
      },
      effects: [
        { type: "ready", target: { type: "contender", controller: "friendly" } },
        {
          type: "modifyStats",
          target: { type: "contender", controller: "friendly" },
          attack: 1,
          defense: 1,
          duration: "endOfNextClashThisTurn",
        },
      ],
    },
  ],
});
