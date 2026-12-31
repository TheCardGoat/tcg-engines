import type { AcTarget } from "@tcg/alpha-clash-types";
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/actions/firing-on-all-cylinders.generated.ts";
const target = {
  type: "card",
  cardTypes: ["clash"],
  controller: "friendly",
  zones: ["clash"],
  affiliations: ["alpha-hunter"],
} satisfies Extract<AcTarget, { type: "card" }>;
export const FiringOnAllCylinders = defineCard(acPrintedCard, {
  targetDeclaration: { target, min: 0, max: 2 },
  effects: [
    {
      type: "grantAbility",
      target: { type: "selected", selector: target },
      duration: "endOfTurn",
      ability: {
        kind: "triggered",
        text: "Trigger - Attack: Deal one damage to target Clash card.",
        trigger: { event: "attackDeclared" },
        effects: [
          {
            type: "chooseTarget",
            target: { type: "card", cardTypes: ["clash"], zones: ["clash"] },
            effects: [
              {
                type: "dealDamage",
                target: { type: "card", cardTypes: ["clash"], zones: ["clash"], chosen: true },
                amount: 1,
                damageType: "non-clash",
              },
            ],
          },
        ],
      },
    },
  ],
});
