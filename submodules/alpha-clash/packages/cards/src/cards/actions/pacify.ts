import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/actions/pacify.generated.ts";
const target = {
  type: "card",
  cardTypes: ["clash"],
  zones: ["clash"],
  excludePlanets: ["Earth"],
  chosen: true,
} as const;
export const Pacify = defineCard(acPrintedCard, {
  effects: [
    { type: "preventAttacking", target, duration: "startOfGrantedNextTurn" },
    { type: "preventObstructing", target, duration: "startOfGrantedNextTurn" },
  ],
});
