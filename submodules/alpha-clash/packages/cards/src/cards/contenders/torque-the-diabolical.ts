//
// Torque, the Diabolical (ac-ac1-096) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
// Folds the KS AC1-096 and DB1-145 printings (rule 201.3). The printed {30}
// pip on the engage activation is not expressible on an activated ability
// (the variant carries no healthThreshold field) — the same recorded gap as
// Magnate's Awakened {10} activation; starting Health 30 keeps the printed
// gate always satisfied in practice.
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/contenders/torque-the-diabolical.generated.ts";

export const TorqueTheDiabolical = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "activated",
      text:
        "Once per turn, during your Primary Phase, you may engage this card. " +
        "If you do, deal one damage to target Clash card.",
      // "You may engage this card. If you do, ..." — engage as the paid cost.
      cost: { kind: "engage", target: { type: "self" } },
      oncePerTurn: true,
      phase: "primary",
      effects: [
        {
          type: "dealDamage",
          target: {
            type: "card",
            controller: "any",
            cardTypes: ["clash"],
            zones: ["clash"],
            chosen: true,
          },
          amount: 1,
          damageType: "non-clash",
        },
      ],
    },
    {
      kind: "triggered",
      text:
        "Whenever non-clash damage is dealt to this Contender, draw one card. " +
        "This ability triggers only once per turn.",
      // Rule 301.3 — the printed {30} pip: active at 30 or less health.
      healthThreshold: 30,
      trigger: { event: "contenderDamaged", combatKind: "non-clash" },
      oncePerTurn: true,
      effects: [{ type: "draw", controller: "friendly", amount: 1 }],
    },
    {
      kind: "triggered",
      text:
        "Whenever non-clash damage is dealt to this Contender, target Clash " +
        "card you control gets +1/+1 until end of turn.",
      // Rule 301.3 — the printed {10} pip: active at 10 or less health.
      healthThreshold: 10,
      trigger: { event: "contenderDamaged", combatKind: "non-clash" },
      effects: [
        {
          type: "chooseTarget",
          target: {
            type: "card",
            controller: "friendly",
            cardTypes: ["clash"],
            zones: ["clash"],
          },
          prompt: "Target Clash card you control gets +1/+1 until end of turn",
          effects: [
            {
              type: "modifyStats",
              target: {
                type: "card",
                controller: "friendly",
                cardTypes: ["clash"],
                chosen: true,
              },
              attack: 1,
              defense: 1,
              duration: "endOfTurn",
            },
          ],
        },
      ],
    },
  ],
});
