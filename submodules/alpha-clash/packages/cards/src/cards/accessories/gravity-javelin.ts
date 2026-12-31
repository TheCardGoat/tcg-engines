import { warOnly, detachJavelin } from "../../authoring/war.ts";
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/gravity-javelin.generated.ts";

const opposing = {
  type: "card",
  zones: ["clash"],
  controller: "opponent",
  cardTypes: ["clash"],
} as const;
const first = { type: "declared", selector: opposing, index: 0 } as const;
const second = { type: "declared", selector: opposing, index: 1 } as const;
export const GravityJavelin = defineCard(acPrintedCard, {
  attachRestriction: warOnly,
  abilities: [
    {
      kind: "static",
      text: "The attached War may detach this to delay two obstructors.",
      condition: { type: "selfAttached" },
      grantAbility: {
        target: { type: "self" },
        ability: {
          kind: "triggered",
          trigger: { event: "attackDeclared" },
          optional: true,
          distinctTargets: true,
          text: "Detach Gravity Javelin? Two opposing Clash cards cannot obstruct this attack and must obstruct the next this turn if able.",
          effects: [
            detachJavelin([
              { type: "preventObstructing", target: first, duration: "endOfClash" },
              { type: "preventObstructing", target: second, duration: "endOfClash" },
              { type: "requireObstruction", target: first, nextAttackThisTurn: true },
              { type: "requireObstruction", target: second, nextAttackThisTurn: true },
            ]),
          ],
        },
      },
    },
  ],
});
