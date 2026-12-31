//
// Plagueholme (ac-ac7-041) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clashgrounds/plagueholme.generated.ts";

export const Plagueholme = defineCard(acPrintedCard, {
  symbols: ["harbinger"],
  abilities: [
    {
      kind: "triggered",
      text: "Trigger - Enter: You may discard a Clashground. If you do, target Clash card gets -1/-1 until end of turn.",
      trigger: { event: "enterPlay" },
      optional: true,
      effects: [
        { type: "discard", controller: "friendly", amount: 1, cardTypes: ["clashground"] },
        {
          type: "conditional",
          condition: { type: "discardedCountAtLeast", value: 1 },
          then: [
            {
              type: "chooseTarget",
              prompt: "Choose a Clash card to get -1/-1",
              target: { type: "card", controller: "any", zones: ["clash"], cardTypes: ["clash"] },
              effects: [
                {
                  type: "modifyStats",
                  target: { type: "card", controller: "any", zones: ["clash"], chosen: true },
                  attack: -1,
                  defense: -1,
                  duration: "endOfTurn",
                },
              ],
            },
          ],
        },
      ],
    },
    {
      kind: "static",
      text: '[Harbinger Symbol] non-Token Clash cards get, "Trigger - Obstruct: This gets +1/+1 until the end of the clash".',
      grantAbility: {
        target: {
          type: "card",
          controller: "any",
          cardTypes: ["clash"],
          affiliations: ["harbinger"],
          nonToken: true,
        },
        ability: {
          kind: "triggered",
          text: "Trigger - Obstruct: This gets +1/+1 until the end of the clash.",
          trigger: { event: "obstructDeclared" },
          condition: { type: "isObstructor" },
          effects: [
            {
              type: "modifyStats",
              target: { type: "self" },
              attack: 1,
              defense: 1,
              duration: "endOfClash",
            },
          ],
        },
      },
    },
    {
      kind: "static",
      text: "[Harbinger Symbol] Clash cards you control get +0/+1.",
      statMod: {
        target: {
          type: "card",
          controller: "friendly",
          cardTypes: ["clash"],
          affiliations: ["harbinger"],
        },
        attack: 0,
        defense: 1,
      },
    },
  ],
});
