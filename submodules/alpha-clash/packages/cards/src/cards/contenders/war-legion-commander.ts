//
// War, Legion Commander (ac-ac2-098) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
// Folds the DB1-146 and AC4-118 printings (rule 201.3).
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/contenders/war-legion-commander.generated.ts";

export const WarLegionCommander = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "static",
      // Official errata (alphaclashtcg.com/banerrata, retrieved 2026-09-20):
      // the granted trigger counts only attacks "declared with a Clash
      // card"; a Contender attack does not advance it.
      text:
        'Clash cards you control get, "Trigger - Attack: If this is the ' +
        'second attack you have declared with a Clash card this turn, draw one card."',
      // Rule 301.3 — the printed {30} pip: active at 30 or less health.
      healthThreshold: 30,
      grantAbility: {
        target: { type: "card", controller: "friendly", cardTypes: ["clash"] },
        ability: {
          kind: "triggered",
          text:
            "Trigger - Attack: If this is the second attack you have declared " +
            "with a Clash card this turn, draw one card.",
          trigger: { event: "attackDeclared" },
          condition: {
            type: "allOf",
            conditions: [
              { type: "isAttacker" },
              {
                type: "attacksDeclaredThisTurn",
                controller: "friendly",
                attackerCardTypes: ["clash"],
                comparison: { operator: "eq", value: 2 },
              },
            ],
          },
          effects: [{ type: "draw", controller: "friendly", amount: 1 }],
        },
      },
    },
    {
      kind: "static",
      text: "Clash tokens you control get +1/+0 and Breakthrough.",
      // Rule 301.3 — the printed {10} pip: active at 10 or less health.
      healthThreshold: 10,
      statMod: {
        target: { type: "card", controller: "friendly", cardTypes: ["clash"], tokenOnly: true },
        attack: 1,
        defense: 0,
      },
      grantKeyword: {
        target: { type: "card", controller: "friendly", cardTypes: ["clash"], tokenOnly: true },
        keyword: "breakthrough",
      },
    },
  ],
});
